"""Keyword rules used when no AI model is available."""
import re
from typing import Any, Dict, List

from .config import DEFAULT_QUESTIONS, SLOTS


MONTHS = (
    r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|"
    r"sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b"
)
_DAY = r"(?:0?[1-9]|[12]\d|3[01])"
_MON = r"(?:0?[1-9]|1[0-2])"
DATE_PATTERNS = [
    # 15 March 2027 / March 15th
    rf"\b(?:{_DAY}(?:st|nd|rd|th)?\s+(?:of\s+)?{MONTHS}(?:,?\s+\d{{4}})?|{MONTHS}\s+{_DAY}(?:st|nd|rd|th)?\b(?:,?\s+\d{{4}})?)",
    # 2027-03-15
    rf"\b20\d\d-{_MON}-{_DAY}\b",
    # 15/03/2027, 15-03-27, 15.03.2027 (a year is required)
    rf"(?<![\d./-])(?:{_DAY}([/-]){_MON}\1(?:20)?\d\d|{_DAY}\.{_MON}\.20\d\d)(?![\d/-])",
    # 15/03 only when a date word comes before it, so "24/7" or "1/2" are ignored
    rf"(?:(?<=\bby )|(?<=\bon )|(?<=\bbefore )|(?<=\bdeadline )|(?<=\bdeadline: )|(?<=\bdue ))(?!24/7){_DAY}/{_MON}(?![\d/])",
]

_NEGATOR = re.compile(
    r"\b(?:no(?!-)(?!\s+(?:problem|rush|worries|later than))|not(?!\s+(?:only|just|sure))|"
    r"don[’']?t(?!\s+(?:forget|have|know))|do not(?!\s+(?:forget|have|know))|without|never|skip|exclude|excluding)\b",
    re.IGNORECASE,
)
# Words that end the reach of a "no"
_SCOPE_END = re.compile(
    r"[.!?;\n]|\b(?:but|however|although|though|instead|just|only|we need|we want|i need|i want|need|add|include|with)\b",
    re.IGNORECASE,
)
_REJECTED_AFTER = re.compile(
    r"^\s*(?:page\s+|feature\s+)?(?:(?:is|are)\s+)?(?:not\s+(?:needed|required|necessary|wanted)|isn[’']t\s+(?:needed|required)|aren[’']t\s+(?:needed|required))\b",
    re.IGNORECASE,
)


def is_negated(text: str, start: int, end: int) -> bool:
    """True when the client is rejecting the thing matched at text[start:end]."""
    if _REJECTED_AFTER.search(text[end : end + 40]):
        return True
    before = text[:start]
    negators = list(_NEGATOR.finditer(before))
    if not negators:
        return False
    between = before[negators[-1].end() :]
    # "don't want / don't need X": the verb directly after the negator is part of it
    between = re.sub(r"^\s*(?:want|need|include|add)(?:ing|ed)?\b", "", between, flags=re.IGNORECASE)
    return len(between) <= 80 and not _SCOPE_END.search(between)

def build_default_reply(
    title: str,
    checklist: List[Dict[str, Any]],
    questions: List[Dict[str, Any]],
    provider: str,
) -> str:
    q_lines = "\n".join(f"{idx + 1}. {q['question']}" for idx, q in enumerate(questions[:5]))
    d_lines = "\n".join(f"- {c['text']} (~{c['estimated_hours']} hrs)" for c in checklist[:5])
    if provider == "gemini":
        return (
            f"Hi! Thanks for sharing the brief for {title}.\n\n"
            f"Initial Scope:\n{d_lines}\n\n"
            f"Quick questions before kickoff:\n{q_lines}\n\n"
            f"Once confirmed, I'll send the final quote and timeline."
        )
    if provider == "chatgpt":
        return (
            f"Hello,\n\nThank you for the project overview for {title}. "
            f"To lock down a fixed timeline and prevent out-of-scope change requests, "
            f"here is the baseline deliverable list:\n{d_lines}\n\n"
            f"Please confirm the following open items in writing before sprint kickoff:\n{q_lines}\n\n"
            f"Best regards,"
        )
    if provider == "claude":
        return (
            f"Hi there!\n\nReally excited about what you're building for {title}. "
            f"From your note, it sounds like we'll be focusing on:\n{d_lines}\n\n"
            f"To make sure we hit the mark and give you an accurate timeline and estimate, "
            f"could you share a few quick details?\n{q_lines}\n\n"
            f"Looking forward to collaborating!"
        )
    return (
        f"Hi,\n\nThanks for reaching out about {title}. Based on your message, here is what I've mapped out so far:\n"
        f"{d_lines}\n\nBefore I finalize the quote and schedule, could you clarify:\n{q_lines}\n\nThanks!"
    )

def apply_provider_style_to_questions(
    questions: List[Dict[str, Any]], provider: str
) -> List[Dict[str, Any]]:
    if provider == "gemini":
        short_map = {
            "Pages": "Exact pages needed for v1?",
            "Features": "Must-have v1 features?",
            "Content Owner": "Who provides copy, logo & images?",
            "Deadline": "Exact launch date?",
            "Budget": "Target budget range?",
            "Definition of Done": "Final sign-off criteria?",
        }
        return [
            {**q, "question": short_map.get(q.get("slot"), q["question"])}
            for q in questions
        ]
    if provider == "chatgpt":
        return [
            {
                **q,
                "question": f"{q['question']} (Confirm in writing before sprint kickoff to prevent scope creep.)",
            }
            for q in questions
        ]
    if provider == "claude":
        styled = []
        for q in questions:
            text = q["question"]
            lowered = text[0].lower() + text[1:] if text else text
            styled.append(
                {
                    **q,
                    "question": f"To make sure we get {q.get('slot', 'this').lower()} just right, {lowered}",
                }
            )
        return styled
    return questions


def rule_based_analyze(raw_text: str, provider: str = "auto") -> Dict[str, Any]:
    items: List[Dict[str, Any]] = []
    vague_phrases: List[Dict[str, Any]] = []
    excluded: List[str] = []

    def find(slot: str, pattern: str, status_val: Any) -> None:
        for m in re.finditer(pattern, raw_text, flags=re.IGNORECASE):
            val = m.group(0).strip()
            if slot in ("Pages", "Features") and is_negated(raw_text, m.start(), m.end()):
                if val.lower() not in excluded:
                    excluded.append(val.lower())
                continue
            st = status_val(val) if callable(status_val) else status_val
            items.append(
                {
                    "item": val,
                    "slot": slot,
                    "status": st,
                    "exact_quote": val,
                    "start": m.start(),
                    "end": m.end(),
                }
            )

    find(
        "Pages",
        r"\b(home ?page|landing ?page|about( us| page)?|contact( us| form| page)?|pricing|menu|gallery|blog|portfolio|dashboard|faq)\b",
        "Confirmed",
    )
    find(
        "Features",
        r"\b(order(ing)? online|online order(ing)?|booking|log ?in|auth\w*|payments?|stripe|razorpay|upi|checkout|cart|newsletter|live chat|search|admin panel|analytics)\b",
        "Confirmed",
    )
    find(
        "Content Owner",
        r"\b(we will provide|client will provide|our marketing manager will deliver|our team has)[^.!?\n]*(logo|photos?|images?|copy|content)\b",
        "Confirmed",
    )
    find("Content Owner", r"\b(logo|photos?|images?|copy|branding)\b", "Unclear")
    for pattern in DATE_PATTERNS:
        find("Deadline", pattern, "Confirmed")
    find(
        "Deadline",
        r"\b(asap|as soon as possible|soon|quickly|urgent|spring|summer|autumn|winter|next (week|month))\b",
        "Unclear",
    )
    find(
        "Budget",
        r"([$₹€£]\s?\d(?:[\d,.]*\d)?k?\b|\b\d(?:[\d,.]*\d)?\s?(usd|inr|rs\b|dollars|rupees)\b)",
        "Confirmed",
    )
    find(
        "Budget",
        r"\b(flexible budget|budget[^.!?\n]*|cheap|affordable|reasonable price)\b",
        lambda m: "Confirmed" if re.search(r"\d", m) else "Unclear",
    )
    find("Definition of Done", r"\b(done when|launch criteria|sign[- ]?off when)[^.!?\n]*", "Confirmed")
    find("Definition of Done", r"\b(sign[- ]?off|approv\w*|acceptance|revisions?)\b", "Unclear")

    vague_patterns = [
        (r"\b(asap|as soon as possible|urgently|soon)\b", "No fixed calendar date; creates delivery expectation mismatch."),
        (r"\b(flexible budget|reasonable price|affordable)\b", "Unbounded budget makes scope trade-offs impossible."),
        (r"\b(maybe|probably|something like|modern|clean|pop|etc\.?|and more)\b", "Open-ended wording often hides unpriced extra scope."),
        (r"\b(quick|simple|just a small|easy)\b", "Minimizer phrasing often masks complex backend or integration work."),
    ]
    for pat, reason in vague_patterns:
        for m in re.finditer(pat, raw_text, flags=re.IGNORECASE):
            vague_phrases.append(
                {
                    "phrase": m.group(0),
                    "reason": reason,
                    "severity": "warning",
                    "start": m.start(),
                    "end": m.end(),
                }
            )

    confirmed_slots = {i["slot"] for i in items if i["status"] == "Confirmed"}
    unclear_slots = {i["slot"] for i in items if i["status"] == "Unclear" and i["slot"] not in confirmed_slots}
    open_slots = [s for s in SLOTS if s not in confirmed_slots]

    checklist: List[Dict[str, Any]] = []
    seen_texts = set()
    hour_boost = 1.25 if provider == "chatgpt" else (0.85 if provider == "gemini" else 1.0)

    for i in items:
        if i["status"] == "Confirmed" and i["slot"] in ("Pages", "Features"):
            label = i["item"][0].upper() + i["item"][1:]
            if label.lower() in seen_texts:
                continue
            seen_texts.add(label.lower())
            base_h = 8 if i["slot"] == "Features" else 4
            checklist.append(
                {
                    "id": f"deliv-{len(checklist) + 1}",
                    "text": f"Build & test {label}" if provider == "chatgpt" else label,
                    "category": "Backend" if i["slot"] == "Features" else "Frontend",
                    "scope_tier": "mvp",
                    "estimated_hours": max(2, int(round(base_h * hour_boost))),
                    "exact_quote": i["exact_quote"],
                    "start": i["start"],
                    "end": i["end"],
                }
            )

    if provider == "chatgpt":
        checklist.append(
            {
                "id": f"deliv-{len(checklist) + 1}",
                "text": "Cross-browser QA, mobile responsiveness & handoff docs",
                "category": "QA",
                "scope_tier": "v2",
                "estimated_hours": 4,
                "exact_quote": "",
                "start": None,
                "end": None,
            }
        )

    questions = []
    for s in open_slots:
        if s in ("Deadline", "Budget") or (s in ("Pages", "Features") and s not in unclear_slots):
            prio = "Blocker"
        elif s == "Definition of Done":
            prio = "Nice to know"
        else:
            prio = "Important"
        questions.append({"question": DEFAULT_QUESTIONS[s], "slot": s, "priority": prio})

    questions = apply_provider_style_to_questions(questions, provider)

    raw_score = ((len(confirmed_slots) + 0.45 * len(unclear_slots)) / len(SLOTS)) * 100
    if provider == "chatgpt":
        raw_score -= min(12, len(vague_phrases) * 3)
    score = max(0, min(100, int(round(raw_score))))

    title = "Client Web Project Scope"
    m_biz = re.search(r"\b(bakery|cafe|restaurant|portfolio|saas|clinic|gym|store|shop|agency|startup)\b", raw_text, flags=re.I)
    if m_biz:
        title = f"{m_biz.group(1).title()} Website Scope"

    return {
        "project_title": title,
        "summary": (
            f"{len(confirmed_slots)}/{len(SLOTS)} core scoping slots confirmed, "
            f"{len(unclear_slots)} unclear, and {len(vague_phrases)} scope-creep risk phrase(s) flagged."
        ),
        "clarity_score": score,
        "items": items,
        "excluded": excluded,
        "vague_phrases": vague_phrases,
        "deliverables_checklist": checklist,
        "client_questions": questions,
        "reply_draft": build_default_reply(title, checklist, questions, provider),
    }
