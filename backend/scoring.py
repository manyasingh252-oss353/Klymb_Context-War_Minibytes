"""
Hackathon scoring formula implementation.

Official rubric:
- Decision correctness: 40 points
- Evidence score: up to 60 points
  Evidence points = 120 * matching_IDs / (submitted_ID_count + expected_ID_count)
  Evaluated against the best-matching accepted minimal evidence set.
- Total: up to 100 points.
- Invalid responses score 0.

IMPORTANT:
A true official evaluation requires the judge's expected evidence set.
This module NEVER invents expected citations.
"""
from __future__ import annotations

from models import ScoreRequest, ScoreResponse

VALID_DECISIONS = {"eligible", "ineligible", "insufficient_information"}
MAX_CITATIONS = 5


def score_submission(req: ScoreRequest) -> ScoreResponse:
    errors: list[str] = []

    if req.submitted_decision not in VALID_DECISIONS:
        errors.append(
            f"Invalid decision '{req.submitted_decision}'. "
            "Must be eligible, ineligible, or insufficient_information."
        )

    if len(req.submitted_citations) > MAX_CITATIONS:
        errors.append(
            f"Submitted {len(req.submitted_citations)} citations, exceeding the maximum of {MAX_CITATIONS}."
        )

    cleaned_submitted: list[str] = []
    seen: set[str] = set()
    duplicates: list[str] = []
    for cid in req.submitted_citations:
        if not isinstance(cid, str) or not cid.strip():
            errors.append("Citations must be non-empty string document IDs.")
            continue
        norm = cid.strip()
        if norm in seen:
            duplicates.append(norm)
        seen.add(norm)
        cleaned_submitted.append(norm)

    if duplicates:
        errors.append(f"Duplicate citation ID(s) are not allowed: {', '.join(sorted(set(duplicates)))}.")

    accepted_sets: list[list[str]] = []
    if req.expected_citation_sets:
        for s in req.expected_citation_sets:
            accepted_sets.append([c.strip() for c in s if isinstance(c, str) and c.strip()])
    elif req.expected_citations is not None:
        accepted_sets.append([c.strip() for c in req.expected_citations if isinstance(c, str) and c.strip()])

    if not accepted_sets:
        errors.append(
            "At least one judge-provided expected citation set is required to compute an official evidence score."
        )

    if errors:
        return ScoreResponse(
            valid=False,
            validation_errors=errors,
            decision_score=0.0,
            evidence_score=0.0,
            total_score=0.0,
            matching_ids=[],
            best_expected_set=[],
            formula_breakdown="Invalid response scores 0 points.",
        )

    decision_score = 40.0 if req.submitted_decision == req.expected_decision else 0.0

    submitted_set = set(cleaned_submitted)
    best_evidence_score = -1.0
    best_matching: list[str] = []
    best_expected: list[str] = []

    for expected_list in accepted_sets:
        expected_unique = list(dict.fromkeys(expected_list))
        expected_set = set(expected_unique)
        matching = [cid for cid in cleaned_submitted if cid in expected_set]
        denom = len(cleaned_submitted) + len(expected_unique)
        if denom == 0:
            ev_score = 60.0
        else:
            ev_score = 120.0 * len(matching) / denom
        if ev_score > best_evidence_score:
            best_evidence_score = ev_score
            best_matching = matching
            best_expected = expected_unique

    evidence_score = round(best_evidence_score, 2)
    total_score = round(decision_score + evidence_score, 2)
    denom = len(cleaned_submitted) + len(best_expected)
    formula_breakdown = (
        f"120 × {len(best_matching)} / ({len(cleaned_submitted)} + {len(best_expected)}) "
        f"= {evidence_score:g} / 60"
        if denom > 0
        else "Both submitted and expected citation sets are empty = 60 / 60"
    )

    return ScoreResponse(
        valid=True,
        validation_errors=[],
        decision_score=decision_score,
        evidence_score=evidence_score,
        total_score=total_score,
        matching_ids=best_matching,
        best_expected_set=best_expected,
        formula_breakdown=formula_breakdown,
    )
