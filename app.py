import json
import os
import re
from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv
import requests

load_dotenv()

app = Flask(__name__)
CORS(app)

SLOTS = [
    "Pages",
    "Features",
    "Content Owner",
    "Deadline",
    "Budget",
    "Definition of Done",
]

QUESTIONS = {
    "Pages": "Which pages should the website include?",
    "Features": "Which features do you need (for example ordering, booking or payments)?",
    "Content Owner": "Who will supply the text, photos and logo, and who owns the final content?",
    "Deadline": "What is the exact launch date or deadline?",
    "Budget": "What budget range should I plan around?",
    "Definition of Done": "How will we agree the project is finished and approved?",
}

PRUNE_API_KEY = os.getenv("PRUNE_API_KEY", "").strip()
PRUNE_BASE_URL = os.getenv("PRUNE_BASE_URL", "https://api.withprune.com/v1").rstrip("/")
LLM_MODEL = os.getenv("LLM_MODEL", "gemini-2.5-flash")


def rule_based_analyze(text: str) -> dict:
    """Evidence-first fallback matching the frontend's exact schema."""
    items = []

    def find(slot: str, pattern: str, status):
        for m in re.finditer(pattern, text, flags=re.IGNORECASE):
            val = m.group(0)
            st = status(val) if callable(status) else status
            items.append({
                "item": val,
                "slot": slot,
                "status": st,
                "exact_quote": val,
                "start": m.start(),
                "end": m.end(),
            })

    mon = r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*"
    find("Pages", r"\b(home ?page|about( us| page)?|contact( us| form| page)?|pricing|menu|gallery|blog|portfolio)\b", "Confirmed")
    find("Features", r"\b(order(ing)? online|online order(ing)?|booking|log ?in|payments?|checkout|newsletter|live chat|search)\b", "Confirmed")
    find("Content Owner", r"\b(logo|photos?|images?|copy)\b", "Unclear")
    find("Deadline", rf"\b(\d{{1,2}}(st|nd|rd|th)?\s+{mon}|{mon}\s+\d{{1,2}}|\d{{1,2}}[/.-]\d{{1,2}}([/.-]\d{{2,4}})?)\b", "Confirmed")
    find("Deadline", r"\b(asap|as soon as possible|soon|quickly|spring|summer|autumn|winter|next (week|month))\b", "Unclear")
    find("Budget", r"[$₹€£]\s?\d[\d,.]*k?|\b\d[\d,.]*\s?(usd|inr|rs|dollars|rupees)\b", "Confirmed")
    find("Budget", r"\bbudget\b[^.!?\n]*", lambda m: "Confirmed" if re.search(r"\d", m) else "Unclear")
    find("Definition of Done", r"\bdone when[^.!?\n]*", "Confirmed")
    find("Definition of Done", r"\b(sign[- ]?off|approv\w*|acceptance)\b", "Unclear")

    open_slots = [
        s for s in SLOTS
        if not any(i["slot"] == s and i["status"] == "Confirmed" for i in items)
    ]
    clarity_score = round(((len(SLOTS) - len(open_slots)) / len(SLOTS)) * 100)

    deliverables = [
        {
            "text": i["item"][0].upper() + i["item"][1:],
            "exact_quote": i["exact_quote"],
            "start": i["start"],
            "end": i["end"],
        }
        for i in items
        if i["status"] == "Confirmed" and i["slot"] in ("Pages", "Features")
    ]

    client_questions = [
        {
            "question": QUESTIONS[s],
            "slot": s,
            "priority": (
                "Blocker"
                if s in ("Deadline", "Budget") or (s in ("Pages", "Features") and not any(i["slot"] == s for i in items))
                else "Nice to know" if s == "Definition of Done"
                else "Important"
            ),
        }
        for s in open_slots
    ]

    return {
        "clarity_score": clarity_score,
        "items": items,
        "deliverables_checklist": deliverables,
        "client_questions": client_questions,
    }


def attach_offsets(raw_text: str, items: list, checklist: list) -> None:
    """Ensure start/end offsets match exact_quote in raw_text when possible."""
    for group in (items, checklist):
        for entry in group:
            q = entry.get("exact_quote") or ""
            if not q:
                continue
            idx = raw_text.find(q)
            if idx >= 0:
                entry["start"] = idx
                entry["end"] = idx + len(q)


def llm_analyze(raw_text: str) -> dict:
    system_prompt = (
        "You are a project scoping analyst. Extract structured requirements strictly from the provided text. "
        "Do NOT invent details. Return ONLY valid JSON with keys: clarity_score (0-100 int), "
        "items (array of {item, slot, status, exact_quote}), "
        "deliverables_checklist (array of {text, exact_quote}), "
        "client_questions (array of {question, slot, priority}). "
        f"Allowed slots: {SLOTS}. "
        "Allowed status: Confirmed, Unclear, Missing. "
        "Allowed priority: Blocker, Important, Nice to know. "
        "Every exact_quote MUST be a verbatim substring of the user's message."
    )

    resp = requests.post(
        f"{PRUNE_BASE_URL}/chat/completions",
        headers={
            "Authorization": f"Bearer {PRUNE_API_KEY}",
            "Content-Type": "application/json",
        },
        json={
            "model": LLM_MODEL,
            "temperature": 0.1,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": raw_text},
            ],
        },
        timeout=30,
    )
    resp.raise_for_status()
    content = resp.json()["choices"][0]["message"]["content"]
    data = json.loads(content)

    items = data.get("items") or []
    checklist = data.get("deliverables_checklist") or []
    attach_offsets(raw_text, items, checklist)
    data["items"] = items
    data["deliverables_checklist"] = checklist
    return data


@app.get("/health")
def health():
    return jsonify({
        "status": "ok",
        "mode": "llm" if PRUNE_API_KEY else "fallback",
    })


@app.post("/analyze")
def analyze():
    payload = request.get_json(silent=True) or {}
    raw_text = str(payload.get("raw_text") or "").strip()
    if not raw_text:
        return jsonify({"error": "raw_text is required"}), 400

    if PRUNE_API_KEY:
        try:
            return jsonify(llm_analyze(raw_text))
        except Exception as e:
            # Graceful fallback so demo never breaks
            result = rule_based_analyze(raw_text)
            result["warning"] = f"LLM fallback used: {type(e).__name__}"
            return jsonify(result)

    return jsonify(rule_based_analyze(raw_text))


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, debug=True)