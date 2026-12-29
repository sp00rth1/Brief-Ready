"""Deterministic detection of sensitive data."""
import re
from typing import Any, Dict, List, Tuple


# Deterministic PII patterns (evaluated on raw_text before/alongside LLM output)
PII_PATTERNS: List[Tuple[str, str, re.Pattern[str]]] = [
    (
        "phone",
        "Phone number",
        re.compile(
            r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b"
        ),
    ),
    (
        "email",
        "Email address",
        re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    ),
    (
        "api_key",
        "API key / token",
        re.compile(r"\b(?:sk-|AIza|AQ\.|ghp_|xox[baprs]-)[A-Za-z0-9_-]{12,}\b"),
    ),
    (
        "pan",
        "PAN identifier",
        re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b"),
    ),
]

def detect_pii(raw_text: str) -> List[Dict[str, Any]]:
    """Detect structured sensitive PII (phones, emails, API keys, PAN) with exact offsets."""
    if not raw_text:
        return []
    hits: List[Dict[str, Any]] = []
    occupied_spans: List[Tuple[int, int]] = []

    for pii_type, label, pattern in PII_PATTERNS:
        for m in pattern.finditer(raw_text):
            val = m.group(0).strip()
            start, end = m.start(), m.end()
            if pii_type == "phone":
                digits = re.sub(r"\D", "", val)
                if len(digits) < 10:
                    continue
            if any(not (end <= s or start >= e) for s, e in occupied_spans):
                continue
            occupied_spans.append((start, end))
            hits.append(
                {
                    "type": pii_type,
                    "label": label,
                    "severity": "sensitive",
                    "text": val,
                    "start": start,
                    "end": end,
                }
            )

    hits.sort(key=lambda h: h["start"])
    return hits
