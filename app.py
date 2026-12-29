import os
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Any, Deque, Dict, Optional

from flask import Flask, jsonify, request as flask_request, send_from_directory
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

from briefready.config import BASE_DIR, DIRECT_MODELS, PROVIDER_STYLES, clean_env_key
from briefready.normalize import normalize_output
from briefready.prompts import build_system_prompt
from briefready.providers import (
    OPENAI_URL,
    call_anthropic_direct,
    call_gemini_direct,
    call_openai_compatible,
    get_json,
)
from briefready.rules import rule_based_analyze

MAX_TEXT_CHARS = 20_000
RATE_LIMIT_PER_MINUTE = 30
DEFAULT_ORIGINS = (
    "https://brief-ready-six-psi.vercel.app,"
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
)

DIST_DIR = os.path.join(BASE_DIR, "dist")
app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 256 * 1024
# Behind a hosting proxy, set TRUST_PROXY=1 so the rate limit counts each visitor separately
if os.getenv("TRUST_PROXY", "").isdigit():
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=int(os.environ["TRUST_PROXY"]))

allowed_origins = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", DEFAULT_ORIGINS).split(",")
    if o.strip()
]
CORS(
    app,
    origins=allowed_origins,
    methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

# 6-hour lazy FX cache (rates per 1 USD)
FX_URL = "https://api.frankfurter.dev/v2/rates?base=USD&quotes=INR,EUR,GBP,CAD,AUD,AED"
FX_TTL_SECONDS = 6 * 60 * 60
FX_CACHE: Dict[str, Any] = {
    "rates": {
        "USD": 1,
        "INR": float(os.getenv("FALLBACK_USD_INR", "85.0")),
        "EUR": 0.92,
        "GBP": 0.79,
        "CAD": 1.39,
        "AUD": 1.54,
        "AED": 3.67,
    },
    "fetched_at": 0.0,
    "updated_at_iso": None,
    "source": "fallback",
}

_hits: Dict[str, Deque[float]] = defaultdict(deque)


def rate_limited(client: str) -> bool:
    now = time.time()
    q = _hits[client]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= RATE_LIMIT_PER_MINUTE:
        return True
    q.append(now)
    return False


def public_error(exc: Exception) -> str:
    """A safe, fixed description of a failed AI call."""
    text = str(exc)
    if text.startswith(("HTTP 401", "HTTP 403")) or (text.startswith("HTTP 400") and "key" in text.lower()):
        return "the API key was rejected."
    if text.startswith("HTTP 429"):
        return "the AI service rate limit or quota was reached."
    if text.startswith("HTTP 404"):
        return "the AI model is not available for this key."
    if any(word in type(exc).__name__ for word in ("Timeout", "Connection")):
        return "the AI service could not be reached."
    return "the AI service returned an unusable response."


@app.get("/health")
def health() -> Any:
    gemini_key = clean_env_key("GEMINI_API_KEY")
    return jsonify(
        {
            "status": "ok",
            "ai_configured": bool(gemini_key),
            "active_provider": "gemini" if gemini_key else "demo",
            "active_model": DIRECT_MODELS["gemini"],
            "providers": list(PROVIDER_STYLES.keys()),
        }
    )


@app.get("/fx")
def get_fx_rate() -> Any:
    """Live exchange rates from Frankfurter, cached for 6 hours."""
    now = time.time()
    is_fresh = FX_CACHE["fetched_at"] > 0 and (now - FX_CACHE["fetched_at"]) < FX_TTL_SECONDS

    if not is_fresh:
        try:
            live = {row["quote"]: float(row["rate"]) for row in get_json(FX_URL, timeout=6)}
            if not live.get("INR", 0) > 40:
                raise ValueError("INR rate missing")
            FX_CACHE["rates"] = {**FX_CACHE["rates"], **{k: v for k, v in live.items() if v > 0}}
            FX_CACHE["fetched_at"] = now
            FX_CACHE["updated_at_iso"] = datetime.now(timezone.utc).isoformat()
            FX_CACHE["source"] = "Frankfurter (live)"
        except Exception as exc:
            app.logger.warning("Exchange rate fetch failed: %s", type(exc).__name__)

    return jsonify(
        {
            "base": "USD",
            "quote": "INR",
            "rate": round(FX_CACHE["rates"]["INR"], 2),
            "rates": FX_CACHE["rates"],
            "cached": is_fresh,
            "cache_ttl_hours": 6,
            "updated_at": FX_CACHE["updated_at_iso"],
            "source": FX_CACHE["source"],
        }
    )


@app.post("/analyze")
def analyze_route() -> Any:
    if rate_limited(flask_request.remote_addr or "?"):
        return jsonify({"error": "Too many requests. Wait a minute and try again."}), 429
    body = flask_request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify({"error": "Send a JSON object with a raw_text field."}), 400
    raw_text = str(body.get("raw_text") or "").strip()
    if not raw_text:
        return jsonify({"error": "raw_text is required"}), 400
    if len(raw_text) > MAX_TEXT_CHARS:
        return jsonify({"error": f"Message is too long (limit {MAX_TEXT_CHARS} characters)."}), 413

    provider = str(body.get("provider") or "auto").strip().lower()
    if provider not in PROVIDER_STYLES:
        provider = "auto"

    client_mode = (
        "strict_stack"
        if str(body.get("client_mode") or "guided").strip().lower() == "strict_stack"
        else "guided"
    )
    requested_program = str(body.get("requested_program") or "").strip()

    byok_key = str(body.get("api_key") or "").strip()
    custom_model = str(body.get("model") or "").strip()
    style = PROVIDER_STYLES[provider]
    system_prompt = build_system_prompt(provider, client_mode, requested_program)
    temp = style["temp"]

    gemini_env_key = clean_env_key("GEMINI_API_KEY")
    openai_env_key = clean_env_key("OPENAI_API_KEY")
    anthropic_env_key = clean_env_key("ANTHROPIC_API_KEY")

    warning = ""
    result: Optional[Dict[str, Any]] = None
    provider_used = provider
    model_used = ""
    is_live_ai = False

    try:
        own_key = byok_key
        if not own_key and provider == "chatgpt":
            own_key = openai_env_key
        if not own_key and provider == "claude":
            own_key = anthropic_env_key

        def use_base_gemini(model: str) -> None:
            nonlocal result, model_used, provider_used, is_live_ai
            if not gemini_env_key:
                raise LookupError("NO_API_KEY")
            result, used_m = call_gemini_direct(gemini_env_key, model, raw_text, system_prompt, temp)
            via = " (via Gemini)" if provider in ("chatgpt", "claude") else ""
            model_used = f"{used_m} · {style['label']}{via}"
            provider_used = f"{provider}-via-gemini"
            is_live_ai = True

        if not own_key:
            use_base_gemini(custom_model or DIRECT_MODELS["gemini"])
        else:
            direct_model = custom_model or DIRECT_MODELS[provider]
            try:
                # "auto" with a user key means a Gemini key
                if provider in ("auto", "gemini"):
                    result, direct_model = call_gemini_direct(own_key, direct_model, raw_text, system_prompt, temp)
                elif provider == "claude":
                    result = call_anthropic_direct(own_key, direct_model, raw_text, system_prompt, temp)
                else:
                    result = call_openai_compatible(
                        os.getenv("OPENAI_BASE_URL", OPENAI_URL), own_key, direct_model, raw_text, system_prompt, temp
                    )
                source = "BYOK" if byok_key else "Live AI"
                model_used = f"{direct_model} · {style['label']} ({source})"
                provider_used = f"{provider}-byok" if byok_key else f"{provider}-direct"
                is_live_ai = True
            except Exception as exc:
                if not gemini_env_key:
                    raise
                app.logger.warning("%s failed, using base Gemini key: %s", provider, type(exc).__name__)
                use_base_gemini(DIRECT_MODELS["gemini"])

    except Exception as exc:
        if isinstance(exc, LookupError) and str(exc) == "NO_API_KEY":
            warning = (
                f"{style['badge']} demo mode — set GEMINI_API_KEY in .env "
                f"or enter a BYOK key in the top bar for live AI."
            )
        else:
            # Exception text can contain URLs or keys, so the browser only gets a fixed message
            warning = f"{style['badge']} fallback used: {public_error(exc)}"
            app.logger.warning("AI call failed: %s", type(exc).__name__)
        print(f"[BriefReady] {warning}")
        result = rule_based_analyze(raw_text, provider=provider)
        provider_used = f"{provider}-fallback"
        model_used = f"Rule-based · {style['label']}"
        is_live_ai = False

    normalized = normalize_output(
        result,
        raw_text,
        provider,
        client_mode=client_mode,
        requested_program=requested_program,
    )
    normalized["client_mode"] = client_mode
    normalized["requested_program"] = requested_program
    normalized["provider_requested"] = provider
    normalized["provider_used"] = provider_used
    normalized["model_used"] = model_used
    normalized["style_label"] = style["label"]
    normalized["is_live_ai"] = is_live_ai
    if warning:
        normalized["warning"] = warning

    return jsonify(normalized)


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path: str) -> Any:
    if os.path.isdir(DIST_DIR):
        target = os.path.join(DIST_DIR, path)
        if path and os.path.exists(target) and os.path.isfile(target):
            return send_from_directory(DIST_DIR, path)
        return send_from_directory(DIST_DIR, "index.html")
    return jsonify(
        {
            "app": "BriefReady API",
            "status": "running",
            "endpoints": ["/health", "/fx", "/analyze"],
            "hint": "Run 'npm run dev' for the frontend dev server.",
        }
    )


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    host = os.getenv("HOST", "127.0.0.1")  # local only unless you opt in
    gemini_key = clean_env_key("GEMINI_API_KEY")
    mode = (
        f"GEMINI LIVE ({DIRECT_MODELS['gemini']})"
        if gemini_key
        else "DEMO FALLBACK (set GEMINI_API_KEY in .env)"
    )
    print(f"[BriefReady] Starting Flask backend on http://{host}:{port}")
    print(f"[BriefReady] Active AI Backend: {mode}")
    app.run(host=host, port=port, debug=False)