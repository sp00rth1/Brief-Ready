"""Turn raw model or rule output into the response the UI expects."""
import json
import math
import re
from typing import Any, Dict, List, Optional, Tuple

from .config import SLOTS
from .pii import detect_pii
from .rules import build_default_reply


def extract_json_object(text: str) -> Dict[str, Any]:
    cleaned = (text or "").strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise ValueError("Model response did not contain a valid JSON object.")
    return json.loads(cleaned[start : end + 1])


def locate_quote(raw_text: str, quote: str) -> Tuple[Optional[int], Optional[int]]:
    if not quote or not raw_text:
        return None, None
    idx = raw_text.find(quote)
    if idx != -1:
        return idx, idx + len(quote)
    match = re.search(re.escape(quote.strip()), raw_text, flags=re.IGNORECASE)
    if match:
        return match.start(), match.end()
    return None, None

def _build_default_prd_and_stack(
    title: str,
    summary: str,
    checklist: List[Dict[str, Any]],
    client_mode: str,
    requested_program: str,
) -> Tuple[Dict[str, Any], Dict[str, Any], Dict[str, Any]]:
    in_scope = [c["text"] for c in checklist if (c.get("scope_tier") or "mvp") == "mvp"]
    out_of_scope = [c["text"] for c in checklist if c.get("scope_tier") == "v2"]

    if client_mode == "strict_stack":
        clean_program = (requested_program or "").strip()
        locked = clean_program or "No stack specified yet"
        stack_rec = {
            "recommended_program": locked,
            "why_it_fits": (
                "Strict Stack mode is active, but no required program was entered yet."
                if not clean_program
                else f"Strictly locked to {locked} as requested by the client."
            ),
            "option_a": {
                "name": locked,
                "summary": (
                    "Enter the client's mandatory stack (e.g., C CLI, Flask, Excel) and re-analyze."
                    if not clean_program
                    else "Requested program with zero stack swaps."
                ),
            },
            "option_b": {
                "name": "Constrained Add-ons",
                "summary": "Only add modules supported natively inside the same runtime.",
            },
        }
        feasibility = {
            "status": "Feasible with Workarounds",
            "note": (
                "Strict Stack mode is active, but no required program was entered. "
                "Add the client's mandatory stack (e.g., C CLI, Flask, Excel) and re-analyze."
                if not clean_program
                else f"Verify platform/OS limits of {locked} before locking final sign-off."
            ),
        }
    else:
        stack_rec = {
            "recommended_program": "Managed Web App / Lightweight Stack",
            "why_it_fits": "Fastest way to launch, share links, and maintain without heavy ops overhead.",
            "option_a": {"name": "Guided Launch Stack", "summary": "Fastest delivery, lowest maintenance for non-technical owners."},
            "option_b": {"name": "Custom Full-Stack", "summary": "Higher upfront effort for custom workflows and scale."},
        }
        feasibility = {
            "status": "Feasible",
            "note": "Guided mode recommends practical tooling tailored to a non-technical buyer.",
        }

    prd = {
        "plain_english_summary": summary,
        "technical_summary": f"{title}: structured around {len(checklist)} deliverables with explicit scope tiers and acceptance checks.",
        "in_scope": in_scope or [c["text"] for c in checklist[:3]],
        "out_of_scope": out_of_scope or ["Post-launch analytics tuning", "Custom third-party ERP integrations"],
        "acceptance_criteria": [
            "All MVP deliverables verified on target devices",
            "Client questions resolved and written sign-off recorded",
        ],
    }
    return stack_rec, feasibility, prd

def normalize_output(
    data: Dict[str, Any],
    raw_text: str,
    provider: str,
    client_mode: str = "guided",
    requested_program: str = "",
) -> Dict[str, Any]:
    raw_items = data.get("items") if isinstance(data.get("items"), list) else []
    items: List[Dict[str, Any]] = []
    seen_slots = set()

    for it in raw_items:
        if not isinstance(it, dict):
            continue
        slot = str(it.get("slot") or "").strip()
        if slot not in SLOTS:
            lower_slot = slot.lower()
            matched = next((s for s in SLOTS if s.lower() == lower_slot), "")
            slot = matched or "Features"
        status_raw = str(it.get("status") or "Missing").strip().lower()
        if "confirm" in status_raw:
            status = "Confirmed"
        elif "unclear" in status_raw or "vague" in status_raw or "partial" in status_raw:
            status = "Unclear"
        else:
            status = "Missing"

        quote = str(it.get("exact_quote") or "").strip()
        start, end = it.get("start"), it.get("end")
        if quote and (start is None or end is None):
            start, end = locate_quote(raw_text, quote)
        # Quote verification: words the client never wrote are not evidence
        if quote and start is None:
            quote = ""
            if status == "Confirmed":
                status = "Unclear"

        seen_slots.add(slot)
        items.append(
            {
                "item": str(it.get("item") or slot).strip(),
                "slot": slot,
                "status": status,
                "exact_quote": quote,
                "start": start,
                "end": end,
            }
        )

    for s in SLOTS:
        if s not in seen_slots:
            items.append(
                {
                    "item": f"No {s.lower()} specified",
                    "slot": s,
                    "status": "Missing",
                    "exact_quote": "",
                    "start": None,
                    "end": None,
                }
            )

    raw_vague = data.get("vague_phrases") if isinstance(data.get("vague_phrases"), list) else []
    vague_phrases: List[Dict[str, Any]] = []
    for vp in raw_vague:
        if isinstance(vp, dict):
            phrase = str(vp.get("phrase") or vp.get("text") or "").strip()
            reason = str(vp.get("reason") or "Ambiguous wording that risks scope creep.").strip()
            severity = str(vp.get("severity") or "warning").strip()
            start, end = vp.get("start"), vp.get("end")
            if phrase and (start is None or end is None):
                start, end = locate_quote(raw_text, phrase)
            if phrase and start is not None:
                vague_phrases.append(
                    {
                        "phrase": phrase,
                        "reason": reason,
                        "severity": severity,
                        "start": start,
                        "end": end,
                    }
                )

    pii_findings = detect_pii(raw_text)
    for hit in pii_findings:
        already_present = any(
            vp.get("start") == hit["start"] and vp.get("end") == hit["end"]
            for vp in vague_phrases
        )
        if not already_present:
            vague_phrases.append(
                {
                    "phrase": hit["text"],
                    "reason": f"Sensitive {hit['label'].lower()} detected; redact or confirm handling before sharing.",
                    "severity": "sensitive",
                    "type": hit["type"],
                    "start": hit["start"],
                    "end": hit["end"],
                }
            )

    raw_checklist = (
        data.get("deliverables_checklist")
        if isinstance(data.get("deliverables_checklist"), list)
        else []
    )
    checklist: List[Dict[str, Any]] = []
    for idx, c in enumerate(raw_checklist):
        if isinstance(c, str):
            text, category, tier, hours, quote, start, end = c.strip(), "Frontend", "mvp", 4, "", None, None
        elif isinstance(c, dict):
            text = str(c.get("text") or c.get("item") or "").strip()
            category = str(c.get("category") or "Frontend").strip()
            tier = "v2" if str(c.get("scope_tier") or "").strip().lower() == "v2" else "mvp"
            try:
                hours = max(1, min(120, int(round(float(c.get("estimated_hours", 4))))))
            except (TypeError, ValueError):
                hours = 4
            quote = str(c.get("exact_quote") or "").strip()
            start, end = c.get("start"), c.get("end")
            if quote and (start is None or end is None):
                start, end = locate_quote(raw_text, quote)
            if start is None:
                quote = ""
        else:
            continue
        if text:
            checklist.append(
                {
                    "id": f"deliv-{idx + 1}",
                    "text": text,
                    "category": category,
                    "scope_tier": tier,
                    "estimated_hours": hours,
                    "exact_quote": quote,
                    "start": start,
                    "end": end,
                }
            )

    if not checklist:
        checklist = [
            {
                "id": "deliv-1",
                "text": "Discovery & Requirements Sign-off",
                "category": "Setup",
                "scope_tier": "mvp",
                "estimated_hours": 3,
                "exact_quote": "",
                "start": None,
                "end": None,
            },
            {
                "id": "deliv-2",
                "text": "Responsive Core Implementation",
                "category": "Frontend",
                "scope_tier": "mvp",
                "estimated_hours": 10,
                "exact_quote": "",
                "start": None,
                "end": None,
            },
        ]

    # "Full v1" must differ from "MVP only", so there is always one optional extra
    if not any(c["scope_tier"] == "v2" for c in checklist):
        checklist.append(
            {
                "id": f"deliv-extra-{len(checklist) + 1}",
                "text": "Extended testing, documentation & handover support",
                "category": "QA",
                "scope_tier": "v2",
                "estimated_hours": 4,
                "exact_quote": "",
                "start": None,
                "end": None,
            }
        )

    raw_questions = (
        data.get("client_questions")
        if isinstance(data.get("client_questions"), list)
        else []
    )
    questions: List[Dict[str, Any]] = []
    for q in raw_questions:
        if isinstance(q, str):
            questions.append({"question": q.strip(), "slot": "Features", "priority": "Important"})
        elif isinstance(q, dict):
            q_text = str(q.get("question") or q.get("text") or "").strip()
            if q_text:
                prio = str(q.get("priority") or "Important").strip()
                if prio not in ("Blocker", "Important", "Nice to know"):
                    prio = "Important"
                questions.append(
                    {
                        "question": q_text,
                        "slot": str(q.get("slot") or "Features").strip(),
                        "priority": prio,
                    }
                )

    score = data.get("clarity_score")
    if not isinstance(score, (int, float)) or not math.isfinite(score):
        confirmed = {i["slot"] for i in items if i["status"] == "Confirmed"}
        unclear = {
            i["slot"]
            for i in items
            if i["status"] == "Unclear" and i["slot"] not in confirmed
        }
        score = round(((len(confirmed) + 0.5 * len(unclear)) / len(SLOTS)) * 100)

    title = str(data.get("project_title") or "").strip()
    if not title:
        first_line = raw_text.strip().splitlines()[0][:48]
        title = first_line + ("..." if len(raw_text.strip().splitlines()[0]) > 48 else "")

    summary = str(data.get("summary") or "").strip()
    if not summary:
        confirmed_count = len({i["slot"] for i in items if i["status"] == "Confirmed"})
        summary = (
            f"Detected {confirmed_count} of {len(SLOTS)} confirmed scoping slots. "
            f"Clarify open blockers before locking fixed pricing or delivery dates."
        )

    reply_draft = str(data.get("reply_draft") or "").strip()
    if not reply_draft:
        reply_draft = build_default_reply(title, [c for c in checklist if c["scope_tier"] == "mvp"], questions, provider)

    default_stack, default_feasibility, default_prd = _build_default_prd_and_stack(
        title, summary, checklist, client_mode, requested_program
    )
    excluded = data.get("excluded")
    if excluded:
        default_prd["out_of_scope"] = [f"{x[0].upper()}{x[1:]} (client said no)" for x in excluded]

    stack_rec = data.get("stack_recommendation") if isinstance(data.get("stack_recommendation"), dict) else default_stack
    feasibility = data.get("feasibility") if isinstance(data.get("feasibility"), dict) else default_feasibility
    prd = data.get("prd") if isinstance(data.get("prd"), dict) else default_prd

    if client_mode == "strict_stack" and not (requested_program or "").strip():
        stack_rec = {**stack_rec, **default_stack}
        feasibility = {**feasibility, **default_feasibility}

    return {
        "project_title": title,
        "summary": summary,
        "clarity_score": max(0, min(100, int(round(score)))),
        "items": items,
        "vague_phrases": vague_phrases,
        "pii_findings": pii_findings,
        "deliverables_checklist": checklist,
        "client_questions": questions,
        "stack_recommendation": {**default_stack, **stack_rec},
        "feasibility": {**default_feasibility, **feasibility},
        "prd": {**default_prd, **prd},
        "reply_draft": reply_draft,
    }
