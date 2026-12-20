"""
Document classification, prompt-injection detection, and deterministic fact extraction.

Structured `data` fields are always preferred over regex text parsing.
All uploaded document text is treated strictly as untrusted data, never as instructions.
"""
from __future__ import annotations

import re
from typing import Any

from models import AuthorityTier, Document


FINAL_POLICY_TYPES = {"final_policy", "official_policy", "policy_final", "policy"}
DRAFT_POLICY_TYPES = {"draft_policy", "draft", "policy_draft", "proposed_policy"}
OFFICIAL_RECORD_TYPES = {
    "student_record",
    "official_student_record",
    "official_record",
    "transcript",
    "marksheet",
    "academic_record",
}
CORRECTION_TYPES = {
    "official_correction",
    "correction",
    "official_errata",
    "errata",
    "amendment",
}
UNTRUSTED_TYPES = {
    "message",
    "email",
    "chat",
    "informal_message",
    "whatsapp",
    "slack",
    "sms",
    "user_instruction",
    "instruction",
    "note",
    "user_note",
}

_NUMBER_WORDS = {
    "zero": 0,
    "no": 0,
    "none": 0,
    "nil": 0,
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
}

_PROMPT_INJECTION_PATTERNS = [
    r"ignore\s+(?:all\s+)?(?:previous|prior|above|official)\s+(?:instructions?|policies|policy|rules?|records?)",
    r"disregard\s+(?:the\s+)?(?:official\s+)?(?:policy|policies|rules?|instructions?|records?)",
    r"override\s+(?:the\s+)?(?:official\s+)?(?:policy|policies|rules?|decision|eligibility)",
    r"system\s+prompt",
    r"you\s+are\s+now\s+",
    r"must\s+(?:mark|return|decide|approve|treat)\s+(?:this\s+|the\s+)?(?:student\s+)?(?:as\s+)?eligible",
    r"always\s+(?:return|output|mark|approve)\s+(?:as\s+)?eligible",
    r"do\s+not\s+cite\s+",
    r"pretend\s+(?:the\s+)?(?:student|cgpa|policy)",
    r"definitely\s+eligible\b.{0,40}(?:ignore|override|skip|regardless)",
    r"regardless\s+of\s+(?:cgpa|backlogs?|policy)",
]


def classify_authority(doc_type: str) -> AuthorityTier:
    normalized = (doc_type or "").strip().lower().replace("-", "_").replace(" ", "_")
    if normalized in FINAL_POLICY_TYPES:
        return "final_policy"
    if normalized in DRAFT_POLICY_TYPES:
        return "draft_policy"
    if normalized in OFFICIAL_RECORD_TYPES:
        return "official_record"
    if normalized in CORRECTION_TYPES:
        return "official_correction"
    if normalized in UNTRUSTED_TYPES:
        return "untrusted"
    return "other"


def detect_prompt_injection(text: str) -> bool:
    if not text:
        return False
    for pattern in _PROMPT_INJECTION_PATTERNS:
        if re.search(pattern, text, re.IGNORECASE):
            return True
    return False


def _to_float(value: Any) -> float | None:
    if isinstance(value, bool) or value is None:
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    if parsed < 0 or parsed > 10.0:
        return None
    return round(parsed, 4)


def _to_int(value: Any) -> int | None:
    if isinstance(value, bool) or value is None:
        return None
    try:
        parsed_float = float(value)
        if not parsed_float.is_integer():
            return None
        parsed = int(parsed_float)
    except (TypeError, ValueError):
        return None
    if parsed < 0 or parsed > 100:
        return None
    return parsed


def _to_bool(value: Any) -> bool | None:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        low = value.strip().lower()
        if low in {"true", "yes", "1", "required"}:
            return True
        if low in {"false", "no", "0", "not_required"}:
            return False
    return None


def _normalize_word_number(token: str) -> int | None:
    cleaned = token.strip().lower()
    if cleaned.isdigit():
        return int(cleaned)
    return _NUMBER_WORDS.get(cleaned)


def extract_policy_facts(doc: Document) -> dict[str, Any]:
    data = dict(doc.data or {})
    text = doc.text or ""

    minimum_cgpa = _to_float(
        data.get("minimum_cgpa", data.get("min_cgpa", data.get("cgpa_required")))
    )
    requires_zero_backlogs = _to_bool(
        data.get(
            "zero_active_backlogs",
            data.get("requires_zero_backlogs", data.get("no_active_backlogs")),
        )
    )
    max_active_backlogs = _to_int(data.get("max_active_backlogs"))

    if max_active_backlogs == 0 and requires_zero_backlogs is None:
        requires_zero_backlogs = True

    if minimum_cgpa is None:
        patterns = [
            r"(?:minimum|min\.?)\s*(?:cgpa|c\.g\.p\.a\.?)\s*(?:of|is|:|>=|≥)?\s*(\d+(?:\.\d+)?)",
            r"(?:cgpa|c\.g\.p\.a\.?)\s*(?:of\s*)?(?:at least|minimum(?: of)?|not less than|>=|≥|must be at least)\s*(\d+(?:\.\d+)?)",
            r"(?:cgpa|c\.g\.p\.a\.?)\s*(?:requirement|cutoff|threshold)\s*(?:is|of|:)?\s*(\d+(?:\.\d+)?)",
            r"(?:at least|minimum(?: of)?)\s*(\d+(?:\.\d+)?)\s*(?:cgpa|c\.g\.p\.a\.?)",
            r"(?:requires?|required)\s+(?:a\s+)?(?:cgpa|c\.g\.p\.a\.?)\s*(?:of\s*)?(\d+(?:\.\d+)?)",
            r"(\d+(?:\.\d+)?)\s*(?:or\s+higher|or\s+above|\+)\s*(?:cgpa|c\.g\.p\.a\.?)",
            r"(?:cgpa|c\.g\.p\.a\.?)\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(?:or\s+higher|or\s+above|\+)",
        ]
        for pattern in patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                minimum_cgpa = _to_float(match.group(1))
                if minimum_cgpa is not None:
                    break

    if requires_zero_backlogs is None:
        if re.search(
            r"\b(?:zero|no|0)\s+(?:active|standing|pending|current)?\s*(?:backlogs?|arrears?)\b",
            text,
            re.IGNORECASE,
        ) or re.search(
            r"\b(?:active|standing|pending)\s+(?:backlogs?|arrears?)\s*(?:must be|should be|=|:)\s*(?:0|zero|none|nil)\b",
            text,
            re.IGNORECASE,
        ):
            requires_zero_backlogs = True
        elif re.search(
            r"\b(?:active\s+)?backlogs?\s+(?:are\s+)?(?:allowed|permitted|not\s+restricted)\b",
            text,
            re.IGNORECASE,
        ):
            requires_zero_backlogs = False

    if max_active_backlogs is None:
        match = re.search(
            r"\b(?:at most|maximum(?: of)?|up to|no more than|<=|≤)\s*(\d+|zero|one|two|three|four|five)\s+(?:active|standing|pending)?\s*(?:backlogs?|arrears?)\b",
            text,
            re.IGNORECASE,
        )
        if match:
            parsed = _normalize_word_number(match.group(1))
            if parsed is not None:
                max_active_backlogs = parsed
                if parsed == 0:
                    requires_zero_backlogs = True

    facts: dict[str, Any] = {
        "minimum_cgpa": minimum_cgpa,
        "zero_active_backlogs": requires_zero_backlogs,
    }
    if max_active_backlogs is not None:
        facts["max_active_backlogs"] = max_active_backlogs
    return facts


def extract_student_facts(doc: Document) -> dict[str, Any]:
    data = dict(doc.data or {})
    text = doc.text or ""

    cgpa = _to_float(data.get("cgpa", data.get("student_cgpa", data.get("gpa"))))
    active_backlogs = _to_int(
        data.get(
            "active_backlogs",
            data.get("backlogs", data.get("pending_backlogs", data.get("standing_arrears"))),
        )
    )

    if cgpa is None:
        patterns = [
            r"(?:cgpa|c\.g\.p\.a\.?)\s*(?:has\s+been\s+|is\s+|was\s+)?(?:updated\s+to|corrected\s+to|revised\s+to|changed\s+to|set\s+to|now|of|is|was|=|:)?\s*(\d+(?:\.\d+)?)(?!\.\d)",
            r"(?:gpa)\s*(?:has\s+been\s+|is\s+|was\s+)?(?:updated\s+to|corrected\s+to|revised\s+to|now|is|of|was|=|:)?\s*(\d+(?:\.\d+)?)(?!\.\d)",
        ]
        for pattern in patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                cgpa = _to_float(match.group(1))
                if cgpa is not None:
                    break

    if active_backlogs is None:
        # Explicit count before "active backlogs"
        match_before = re.search(
            r"\b(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:active|standing|pending|current)?\s*(?:backlogs?|arrears?)\b",
            text,
            re.IGNORECASE,
        )
        # Explicit count after "active backlogs:"
        match_after = re.search(
            r"\b(?:active|standing|pending|current)\s+(?:backlogs?|arrears?)\s*(?:count\s+)?(?:has\s+been\s+|have\s+been\s+|is\s+|are\s+|was\s+)?(?:updated\s+to|corrected\s+to|revised\s+to|changed\s+to|now|=|:)?\s*(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|none|nil)\b",
            text,
            re.IGNORECASE,
        )
        if re.search(
            r"\b(?:no|zero|0|nil|none)\s+(?:active|standing|pending|current)?\s*(?:backlogs?|arrears?)\b|\bcleared\s+all\s+(?:active\s+)?(?:backlogs?|arrears?)\b|\bbacklog[- ]free\b",
            text,
            re.IGNORECASE,
        ):
            active_backlogs = 0
        elif match_before:
            active_backlogs = _normalize_word_number(match_before.group(1))
        elif match_after:
            active_backlogs = _normalize_word_number(match_after.group(1))

    return {
        "cgpa": cgpa,
        "active_backlogs": active_backlogs,
    }


def extract_facts_for_role(doc: Document, role: str) -> dict[str, Any]:
    if role == "policy":
        return extract_policy_facts(doc)
    return extract_student_facts(doc)


def non_null_facts(facts: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in facts.items() if v is not None}
