"""Calls to Gemini, OpenAI-compatible and Anthropic APIs."""
import json
from typing import Any, Dict, List, Optional, Tuple

import requests

from .config import GEMINI_FALLBACK_MODELS
from .normalize import extract_json_object


GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models"
OPENAI_URL = "https://api.openai.com/v1"

def _extract_error_message(raw_body: str) -> str:
    try:
        parsed = json.loads(raw_body)
        err = parsed.get("error")
        if isinstance(err, dict) and err.get("message"):
            return str(err["message"])[:220]
    except Exception:
        pass
    return " ".join((raw_body or "").split())[:220]


def _post_json(url: str, payload: Dict[str, Any], headers: Dict[str, str], timeout: int = 35) -> Dict[str, Any]:
    resp = requests.post(url, json=payload, headers={"User-Agent": "BriefReady/1.0", **headers}, timeout=timeout)
    if resp.status_code >= 400:
        raise RuntimeError(f"HTTP {resp.status_code}: {_extract_error_message(resp.text)}")
    return resp.json()


def get_json(url: str, headers: Optional[Dict[str, str]] = None, timeout: int = 8) -> Dict[str, Any]:
    resp = requests.get(url, headers={"User-Agent": "BriefReady/1.0", **(headers or {})}, timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def call_openai_compatible(
    base_url: str,
    api_key: str,
    model: str,
    raw_text: str,
    system_prompt: str,
    temperature: float,
) -> Dict[str, Any]:
    url = (base_url or OPENAI_URL).rstrip("/") + "/chat/completions"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }
    payload = {
        "model": model,
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Client request:\n\n{raw_text}"},
        ],
    }
    data = _post_json(url, payload, headers)
    content = data["choices"][0]["message"]["content"]
    return extract_json_object(content)


def _discover_gemini_model(api_key: str) -> Optional[str]:
    """Ask Gemini API which generateContent Flash model is enabled for this API key."""
    try:
        data = get_json(GEMINI_URL, headers={"x-goog-api-key": api_key})
        candidates = []
        for m in data.get("models", []):
            methods = m.get("supportedGenerationMethods") or []
            name = str(m.get("name") or "").removeprefix("models/")
            if "generateContent" not in methods or not name:
                continue
            if any(skip in name for skip in ("image", "tts", "live", "audio", "transcribe", "embedding")):
                continue
            candidates.append(name)
        for kw in ("flash-lite", "hydrogen", "flash", "helium", "gemini"):
            for c in candidates:
                if kw in c:
                    return c
    except Exception as exc:
        print(f"[BriefReady] Model discovery failed -> {exc}")
    return None


def call_gemini_direct(
    api_key: str,
    model: str,
    raw_text: str,
    system_prompt: str,
    temperature: float,
) -> Tuple[Dict[str, Any], str]:
    headers = {"Content-Type": "application/json", "x-goog-api-key": api_key}
    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"parts": [{"text": f"Client request:\n\n{raw_text}"}]}],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json",
        },
    }

    candidates: List[str] = []
    for m in [model.removeprefix("models/")] + GEMINI_FALLBACK_MODELS:
        if m and m not in candidates:
            candidates.append(m)

    last_exc: Optional[Exception] = None
    for cand in candidates:
        url = f"{GEMINI_URL}/{cand}:generateContent"
        try:
            data = _post_json(url, payload, headers)
            content = data["candidates"][0]["content"]["parts"][0]["text"]
            return extract_json_object(content), cand
        except RuntimeError as exc:
            last_exc = exc
            if "HTTP 404" in str(exc):
                print(f"[BriefReady] Gemini model '{cand}' returned 404, trying next available model...")
                continue
            raise

    discovered = _discover_gemini_model(api_key)
    if discovered and discovered not in candidates:
        print(f"[BriefReady] Auto-discovered active Gemini model: {discovered}")
        url = f"{GEMINI_URL}/{discovered}:generateContent"
        data = _post_json(url, payload, headers)
        content = data["candidates"][0]["content"]["parts"][0]["text"]
        return extract_json_object(content), discovered

    if last_exc:
        raise last_exc
    raise RuntimeError("No working Gemini model found for this API key.")


def call_anthropic_direct(
    api_key: str,
    model: str,
    raw_text: str,
    system_prompt: str,
    temperature: float,
) -> Dict[str, Any]:
    url = "https://api.anthropic.com/v1/messages"
    headers = {
        "Content-Type": "application/json",
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
    }
    payload = {
        "model": model,
        "max_tokens": 8000,
        "thinking": {"type": "disabled"},
        "system": system_prompt,
        "messages": [{"role": "user", "content": f"Client request:\n\n{raw_text}"}],
    }
    data = _post_json(url, payload, headers)
    content = "".join(block.get("text", "") for block in data["content"] if block.get("type") == "text")
    return extract_json_object(content)
