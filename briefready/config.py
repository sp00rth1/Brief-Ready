"""Environment, scoping slots and provider styles."""
import os


try:
    from dotenv import load_dotenv
except ImportError:
    load_dotenv = None

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _load_env_file() -> None:
    """Load .env using python-dotenv if installed, otherwise pure-Python fallback."""
    env_path = os.path.join(BASE_DIR, ".env")
    if load_dotenv is not None:
        load_dotenv(dotenv_path=env_path, override=False)
        return
    if not os.path.isfile(env_path):
        return
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key:
                os.environ[key] = val


_load_env_file()

SLOTS = [
    "Pages",
    "Features",
    "Content Owner",
    "Deadline",
    "Budget",
    "Definition of Done",
]

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
GEMINI_FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-4-hydrogen",
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
    "gemini-2.5-flash-lite",
]

_ENV_GEMINI_MODEL = (
    os.getenv("GEMINI_MODEL") or os.getenv("LLM_MODEL") or DEFAULT_GEMINI_MODEL
).strip() or DEFAULT_GEMINI_MODEL
if _ENV_GEMINI_MODEL == "gemini-2.5-flash":
    _ENV_GEMINI_MODEL = DEFAULT_GEMINI_MODEL

DIRECT_MODELS = {
    "auto": _ENV_GEMINI_MODEL,
    "gemini": _ENV_GEMINI_MODEL,
    "chatgpt": os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini",
    "claude": os.getenv("ANTHROPIC_MODEL", "claude-haiku-5-5").strip() or "claude-haiku-5-5",
}

PROVIDER_STYLES = {
    "auto": {
        "label": "Balanced",
        "badge": "Auto · Balanced",
        "prompt": (
            "Tone: balanced, concise, practical freelance scoping consultant. "
            "Cover all 6 core slots cleanly, keep deliverables actionable, and write clear yes/no client questions."
        ),
        "temp": 0.15,
    },
    "gemini": {
        "label": "Fast & Concise",
        "badge": "Gemini · Fast & Concise",
        "prompt": (
            "Tone: ultra-concise, action-first, executive summary style. "
            "Keep checklist items short (3-6 words), estimate lean MVP hours, "
            "and write punchy, direct client questions with zero fluff."
        ),
        "temp": 0.2,
    },
    "chatgpt": {
        "label": "Strict & Detailed",
        "badge": "ChatGPT · Strict PM",
        "prompt": (
            "Tone: rigorous, technical, risk-averse project manager. "
            "Flag EVERY ambiguous or informal requirement as 'Unclear', break deliverables into granular tasks "
            "with realistic QA/testing hours, and write detailed edge-case questions covering scope creep, revisions, and handoff."
        ),
        "temp": 0.1,
    },
    "claude": {
        "label": "Client-Friendly",
        "badge": "Claude · Client-Friendly",
        "prompt": (
            "Tone: warm, consultative, diplomatic creative partner. "
            "Phrase client_questions politely as collaborative discovery questions suitable to send directly "
            "to a non-technical client without sounding pushy, and write a friendly reply_draft."
        ),
        "temp": 0.3,
    },
}

DEFAULT_QUESTIONS = {
    "Pages": "Which exact pages should the website include (e.g., Home, Menu, About, Contact)?",
    "Features": "Which core features must be included in v1 (e.g., online ordering, payments, booking, login)?",
    "Content Owner": "Who will provide the final text copy, product photos, and brand logo before development starts?",
    "Deadline": "What is your exact target launch date, and is it tied to a fixed event?",
    "Budget": "What budget range are you targeting so we can tailor scope and priorities accordingly?",
    "Definition of Done": "What criteria will we use to agree the project is complete and ready for final sign-off?",
}

def clean_env_key(env_name: str) -> str:
    val = os.getenv(env_name, "").strip().strip('"').strip("'")
    if not val or val.upper().startswith("PASTE_") or "your_" in val.lower():
        return ""
    return val
