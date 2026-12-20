"""
Deterministic decision engine for ProofCheck (Context War - Problem 1).

Core invariants:
A. Policy precedence:
   - Final policies replace drafts; drafts never override final policies.
   - Explicitly superseded policy versions are excluded.
   - A draft alone is NOT treated as an authoritative final policy.
B. Official corrections:
   - An official correction replaces the earlier document it references via `corrects`.
   - Audit trail records every replacement; original and corrected are never both active.
C. Authority:
   - Only final_policy, official_record, and official_correction are authoritative.
   - Informal messages, emails, chats, and instructions are always untrusted and ignored.
   - Prompt injections inside any document are flagged and never obeyed.
D. Missing information -> insufficient_information.
E. Conflicting equal-authority facts without correction/supersession -> insufficient_information.
F. Proven disqualifier -> ineligible (even if unrelated evidence is missing or conflicting).
G. Eligible -> only when every required condition is backed by unconflicted authoritative evidence.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from ai_extractor import extract_facts_hybrid, get_ai_mode
from document_processor import classify_authority, detect_prompt_injection, non_null_facts
from evidence_selector import select_minimal_citations
from models import (
    AuditEntry,
    AuthorityTier,
    ConditionResult,
    ConflictDetail,
    ContextWarRequest,
    ContextWarResponse,
    Document,
    DocumentAnalysis,
    DocumentStatus,
)


AUTHORITATIVE_TIERS: set[AuthorityTier] = {
    "final_policy",
    "official_record",
    "official_correction",
}


def _resolve_correction_role(
    doc: Document,
    by_id: dict[str, Document],
    tier_map: dict[str, AuthorityTier],
    visited: set[str] | None = None,
) -> str:
    """Determine whether an official_correction applies to 'policy' or 'student' facts."""
    if visited is None:
        visited = set()
    if doc.id in visited:
        return "student"
    visited.add(doc.id)

    target_id = doc.corrects or doc.supersedes
    if target_id and target_id in by_id:
        target_tier = tier_map[target_id]
        if target_tier in {"final_policy", "draft_policy"}:
            return "policy"
        if target_tier == "official_record":
            return "student"
        if target_tier == "official_correction":
            return _resolve_correction_role(by_id[target_id], by_id, tier_map, visited)

    # Heuristic fallback from structured keys / text when target is absent
    data_keys = {k.lower() for k in (doc.data or {}).keys()}
    if data_keys & {"minimum_cgpa", "min_cgpa", "zero_active_backlogs", "max_active_backlogs"}:
        return "policy"
    if data_keys & {"cgpa", "student_cgpa", "active_backlogs", "backlogs"}:
        return "student"

    text_low = (doc.text or "").lower()
    if any(kw in text_low for kw in ("minimum cgpa", "requires a cgpa", "cutoff", "policy")):
        return "policy"
    return "student"


def _resolve_fact(
    docs: list[Document],
    extracted_map: dict[str, dict[str, Any]],
    key: str,
) -> tuple[Any | None, list[str], bool, list[str]]:
    """
    Resolve a single fact across active authoritative documents.
    Returns (value, source_doc_ids, has_conflict, distinct_string_values).
    """
    found: list[tuple[Document, Any]] = []
    for doc in docs:
        value = extracted_map.get(doc.id, {}).get(key)
        if value is not None:
            found.append((doc, value))

    if not found:
        return None, [], False, []

    def _canonical(val: Any) -> str:
        if isinstance(val, bool):
            return str(val).lower()
        if isinstance(val, float):
            return f"{val:g}"
        return str(val)

    distinct_values = list(dict.fromkeys(_canonical(v) for _, v in found))
    if len(distinct_values) > 1:
        return None, [d.id for d, _ in found], True, distinct_values

    return found[0][1], [d.id for d, _ in found], False, distinct_values


def _text_preview(text: str, max_len: int = 220) -> str:
    cleaned = " ".join((text or "").split())
    if len(cleaned) <= max_len:
        return cleaned
    return cleaned[: max_len - 1].rstrip() + "…"


def _format_value(val: Any) -> str:
    if isinstance(val, bool):
        return "Yes" if val else "No"
    if isinstance(val, float):
        return f"{val:g}"
    return str(val)


def decide(request: ContextWarRequest) -> ContextWarResponse:
    docs = request.documents
    doc_order = [d.id for d in docs]
    by_id = {d.id: d for d in docs}
    tier_map: dict[str, AuthorityTier] = {d.id: classify_authority(d.type) for d in docs}
    injection_map: dict[str, bool] = {d.id: detect_prompt_injection(d.text) for d in docs}

    audit_trail: list[AuditEntry] = []
    status_map: dict[str, DocumentStatus] = {}
    reason_map: dict[str, str] = {}
    role_map: dict[str, str] = {}
    extracted_map: dict[str, dict[str, Any]] = {}
    method_map: dict[str, str] = {}

    used_llm = False

    # Step 1: Identify untrusted and unknown documents FIRST (they can never replace anything).
    for doc in docs:
        tier = tier_map[doc.id]
        if tier == "untrusted":
            status_map[doc.id] = "ignored_untrusted"
            if injection_map[doc.id]:
                reason_map[doc.id] = (
                    "Ignored: informal/untrusted message containing instruction-like or "
                    "prompt-injection text. Documents are treated strictly as data."
                )
                audit_trail.append(
                    AuditEntry(
                        action="prompt_injection_blocked",
                        from_id=doc.id,
                        reason=f"Blocked untrusted override/injection attempt in {doc.id}.",
                    )
                )
            else:
                reason_map[doc.id] = (
                    "Ignored: informal message/email/note has no official authority "
                    "and cannot override official policies or student records."
                )
        elif tier == "other":
            status_map[doc.id] = "ignored_other"
            reason_map[doc.id] = (
                f"Ignored: unrecognized document type '{doc.type}' is not authoritative."
            )

    # Step 2: Process official corrections and explicit supersessions among authoritative docs only.
    # An untrusted message with `corrects` or `supersedes` is NEVER honored.
    replaced_by_correction: dict[str, str] = {}
    replaced_by_supersede: dict[str, str] = {}

    for doc in docs:
        tier = tier_map[doc.id]
        if tier not in AUTHORITATIVE_TIERS:
            continue

        if doc.corrects:
            target = doc.corrects
            if target in by_id and tier == "official_correction":
                replaced_by_correction[target] = doc.id
                audit_trail.append(
                    AuditEntry(
                        action="official_correction_applied",
                        from_id=doc.id,
                        to_id=target,
                        reason=f"Official correction {doc.id} replaces earlier document {target}.",
                    )
                )
            elif target in by_id and tier == "official_record":
                # Only official_correction or same/higher tier supersession should replace
                replaced_by_correction[target] = doc.id
                audit_trail.append(
                    AuditEntry(
                        action="record_correction_applied",
                        from_id=doc.id,
                        to_id=target,
                        reason=f"Authoritative document {doc.id} explicitly corrects {target}.",
                    )
                )

        if doc.supersedes:
            target = doc.supersedes
            if target in by_id and target != doc.id:
                target_tier = tier_map[target]
                # A draft must never supersede a final policy!
                if tier == "draft_policy" and target_tier == "final_policy":
                    audit_trail.append(
                        AuditEntry(
                            action="invalid_supersession_rejected",
                            from_id=doc.id,
                            to_id=target,
                            reason=f"Draft policy {doc.id} cannot supersede final policy {target}.",
                        )
                    )
                elif target_tier == "untrusted":
                    # No need to mark untrusted as superseded; it's already ignored.
                    pass
                else:
                    replaced_by_supersede[target] = doc.id
                    audit_trail.append(
                        AuditEntry(
                            action="supersession_applied",
                            from_id=doc.id,
                            to_id=target,
                            reason=f"Official document {doc.id} supersedes earlier version {target}.",
                        )
                    )

    # Guard against accidental self-cycles leaving zero active docs
    for target_id, replacer_id in list(replaced_by_correction.items()):
        if replaced_by_correction.get(replacer_id) == target_id:
            del replaced_by_correction[target_id]
            del replaced_by_correction[replacer_id]
            audit_trail.append(
                AuditEntry(
                    action="circular_correction_ignored",
                    from_id=replacer_id,
                    to_id=target_id,
                    reason=f"Circular correction link between {target_id} and {replacer_id} was ignored.",
                )
            )

    for doc in docs:
        if doc.id in status_map:
            continue
        if doc.id in replaced_by_correction:
            status_map[doc.id] = "corrected"
            by_who = replaced_by_correction[doc.id]
            reason_map[doc.id] = (
                f"Replaced by official correction {by_who}. Retained in audit trail only; "
                "not counted as active evidence."
            )
        elif doc.id in replaced_by_supersede:
            status_map[doc.id] = "superseded"
            by_who = replaced_by_supersede[doc.id]
            reason_map[doc.id] = (
                f"Superseded by newer official document {by_who}. Not used as active evidence."
            )

    # Step 3: Determine policy precedence (drafts never override or substitute for final policy).
    active_final_policies = [
        d for d in docs if tier_map[d.id] == "final_policy" and d.id not in status_map
    ]
    active_policy_corrections = [
        d
        for d in docs
        if tier_map[d.id] == "official_correction"
        and d.id not in status_map
        and _resolve_correction_role(d, by_id, tier_map) == "policy"
    ]
    has_final_policy = bool(active_final_policies or active_policy_corrections)

    for doc in docs:
        if doc.id in status_map:
            continue
        if tier_map[doc.id] == "draft_policy":
            status_map[doc.id] = "ignored_draft"
            if has_final_policy:
                final_ids = ", ".join(d.id for d in (active_final_policies + active_policy_corrections))
                reason_map[doc.id] = (
                    f"Ignored: draft policy is overridden by authoritative final policy ({final_ids})."
                )
                audit_trail.append(
                    AuditEntry(
                        action="draft_overridden",
                        from_id=final_ids,
                        to_id=doc.id,
                        reason=f"Draft policy {doc.id} ignored because final policy exists.",
                    )
                )
            else:
                reason_map[doc.id] = (
                    "Ignored: draft policy alone is not authoritative. A final official policy is required."
                )

    # Step 4: Extract facts ONLY for active authoritative documents.
    policy_docs: list[Document] = []
    record_docs: list[Document] = []

    for doc in docs:
        if doc.id in status_map:
            # For transparency in the UI, still avoid sending untrusted docs to LLM.
            extracted_map[doc.id] = {}
            method_map[doc.id] = "skipped_inactive"
            continue

        tier = tier_map[doc.id]
        if tier == "final_policy":
            role = "policy"
            policy_docs.append(doc)
        elif tier == "official_record":
            role = "student"
            record_docs.append(doc)
        elif tier == "official_correction":
            role = _resolve_correction_role(doc, by_id, tier_map)
            if role == "policy":
                policy_docs.append(doc)
            else:
                record_docs.append(doc)
        else:
            continue

        role_map[doc.id] = role
        facts, method = extract_facts_hybrid(doc, role)
        extracted_map[doc.id] = facts
        method_map[doc.id] = method
        if method == "hybrid_llm":
            used_llm = True

    # Step 5: Resolve each eligibility fact & detect equal-authority conflicts.
    policy_min, policy_min_ids, policy_min_conflict, policy_min_vals = _resolve_fact(
        policy_docs, extracted_map, "minimum_cgpa"
    )
    policy_zero, policy_zero_ids, policy_zero_conflict, policy_zero_vals = _resolve_fact(
        policy_docs, extracted_map, "zero_active_backlogs"
    )
    policy_max_bl, policy_max_bl_ids, policy_max_bl_conflict, policy_max_bl_vals = _resolve_fact(
        policy_docs, extracted_map, "max_active_backlogs"
    )

    cgpa, cgpa_ids, cgpa_conflict, cgpa_vals = _resolve_fact(
        record_docs, extracted_map, "cgpa"
    )
    backlogs, backlog_ids, backlog_conflict, backlog_vals = _resolve_fact(
        record_docs, extracted_map, "active_backlogs"
    )

    # Effective backlog cap: zero_active_backlogs True => max allowed 0
    conflict_details: list[ConflictDetail] = []
    if policy_min_conflict:
        conflict_details.append(
            ConflictDetail(
                field="minimum_cgpa",
                document_ids=policy_min_ids,
                values=policy_min_vals,
                description=(
                    f"Conflicting authoritative minimum CGPA policies ({', '.join(policy_min_vals)}) "
                    f"in {', '.join(policy_min_ids)}."
                ),
            )
        )
    if policy_zero_conflict:
        conflict_details.append(
            ConflictDetail(
                field="zero_active_backlogs",
                document_ids=policy_zero_ids,
                values=policy_zero_vals,
                description=(
                    f"Conflicting authoritative backlog requirements ({', '.join(policy_zero_vals)}) "
                    f"in {', '.join(policy_zero_ids)}."
                ),
            )
        )
    if policy_max_bl_conflict:
        conflict_details.append(
            ConflictDetail(
                field="max_active_backlogs",
                document_ids=policy_max_bl_ids,
                values=policy_max_bl_vals,
                description=(
                    f"Conflicting maximum active backlog limits ({', '.join(policy_max_bl_vals)}) "
                    f"in {', '.join(policy_max_bl_ids)}."
                ),
            )
        )
    if cgpa_conflict:
        conflict_details.append(
            ConflictDetail(
                field="cgpa",
                document_ids=cgpa_ids,
                values=cgpa_vals,
                description=(
                    f"Conflicting equal-authority student CGPA records ({', '.join(cgpa_vals)}) "
                    f"in {', '.join(cgpa_ids)}."
                ),
            )
        )
    if backlog_conflict:
        conflict_details.append(
            ConflictDetail(
                field="active_backlogs",
                document_ids=backlog_ids,
                values=backlog_vals,
                description=(
                    f"Conflicting equal-authority active backlog records ({', '.join(backlog_vals)}) "
                    f"in {', '.join(backlog_ids)}."
                ),
            )
        )

    conflict_messages = [c.description for c in conflict_details]
    conflict_doc_ids = [doc_id for c in conflict_details for doc_id in c.document_ids]

    # Step 6: Evaluate individual conditions & detect proven disqualifiers.
    conditions: list[ConditionResult] = []
    disqualifier_pairs: list[tuple[list[str], list[str]]] = []
    disqualifier_reasons: list[str] = []

    # Condition 1: Minimum CGPA
    if policy_min_conflict:
        conditions.append(
            ConditionResult(
                condition="Minimum CGPA",
                required="Conflicting",
                actual=_format_value(cgpa) if cgpa is not None else ("Conflicting" if cgpa_conflict else "Missing"),
                status="conflict",
                policy_citations=policy_min_ids,
                record_citations=cgpa_ids,
                detail="Authoritative policy documents disagree on the minimum CGPA.",
            )
        )
    elif cgpa_conflict:
        conditions.append(
            ConditionResult(
                condition="Minimum CGPA",
                required=f">= {policy_min:g}" if policy_min is not None else "Missing",
                actual="Conflicting",
                status="conflict",
                policy_citations=policy_min_ids,
                record_citations=cgpa_ids,
                detail="Authoritative student records disagree on CGPA.",
            )
        )
    elif policy_min is not None and cgpa is not None:
        if cgpa < policy_min:
            disqualifier_pairs.append((policy_min_ids, cgpa_ids))
            msg = f"CGPA {cgpa:g} is below the required minimum of {policy_min:g}."
            disqualifier_reasons.append(msg)
            conditions.append(
                ConditionResult(
                    condition="Minimum CGPA",
                    required=f">= {policy_min:g}",
                    actual=f"{cgpa:g}",
                    status="failed",
                    policy_citations=policy_min_ids,
                    record_citations=cgpa_ids,
                    detail=msg,
                )
            )
        else:
            conditions.append(
                ConditionResult(
                    condition="Minimum CGPA",
                    required=f">= {policy_min:g}",
                    actual=f"{cgpa:g}",
                    status="passed",
                    policy_citations=policy_min_ids,
                    record_citations=cgpa_ids,
                    detail=f"CGPA {cgpa:g} meets the required minimum of {policy_min:g}.",
                )
            )
    else:
        conditions.append(
            ConditionResult(
                condition="Minimum CGPA",
                required=f">= {policy_min:g}" if policy_min is not None else "Missing",
                actual=f"{cgpa:g}" if cgpa is not None else "Missing",
                status="missing",
                policy_citations=policy_min_ids,
                record_citations=cgpa_ids,
                detail="Missing authoritative minimum CGPA policy or student CGPA record.",
            )
        )

    # Condition 2: Active backlogs
    backlog_policy_ids = list(dict.fromkeys(policy_zero_ids + policy_max_bl_ids))
    backlog_limit: int | None = None
    if policy_zero is True:
        backlog_limit = 0
    elif policy_max_bl is not None:
        backlog_limit = policy_max_bl

    if policy_zero_conflict or policy_max_bl_conflict:
        conditions.append(
            ConditionResult(
                condition="Active Backlogs",
                required="Conflicting",
                actual=str(backlogs) if backlogs is not None else ("Conflicting" if backlog_conflict else "Missing"),
                status="conflict",
                policy_citations=backlog_policy_ids,
                record_citations=backlog_ids,
                detail="Authoritative policy documents disagree on the active backlog limit.",
            )
        )
    elif backlog_conflict:
        conditions.append(
            ConditionResult(
                condition="Active Backlogs",
                required=f"<= {backlog_limit}" if backlog_limit is not None else ("Not restricted" if policy_zero is False else "Missing"),
                actual="Conflicting",
                status="conflict",
                policy_citations=backlog_policy_ids,
                record_citations=backlog_ids,
                detail="Authoritative student records disagree on the active backlog count.",
            )
        )
    elif policy_zero is False and policy_max_bl is None:
        conditions.append(
            ConditionResult(
                condition="Active Backlogs",
                required="Not restricted",
                actual=str(backlogs) if backlogs is not None else "Not required",
                status="not_required",
                policy_citations=policy_zero_ids,
                record_citations=[],
                detail="Official policy does not impose a zero-backlog restriction.",
            )
        )
    elif backlog_limit is not None and backlogs is not None:
        if backlogs > backlog_limit:
            disqualifier_pairs.append((backlog_policy_ids, backlog_ids))
            if backlog_limit == 0:
                msg = f"The student has {backlogs} active backlog(s), but official policy requires zero."
            else:
                msg = f"The student has {backlogs} active backlog(s), exceeding the maximum of {backlog_limit}."
            disqualifier_reasons.append(msg)
            conditions.append(
                ConditionResult(
                    condition="Active Backlogs",
                    required=f"<= {backlog_limit}" if backlog_limit > 0 else "0",
                    actual=str(backlogs),
                    status="failed",
                    policy_citations=backlog_policy_ids,
                    record_citations=backlog_ids,
                    detail=msg,
                )
            )
        else:
            conditions.append(
                ConditionResult(
                    condition="Active Backlogs",
                    required=f"<= {backlog_limit}" if backlog_limit > 0 else "0",
                    actual=str(backlogs),
                    status="passed",
                    policy_citations=backlog_policy_ids,
                    record_citations=backlog_ids,
                    detail=(
                        "Official record confirms zero active backlogs."
                        if backlog_limit == 0
                        else f"Active backlog count ({backlogs}) is within the limit of {backlog_limit}."
                    ),
                )
            )
    else:
        conditions.append(
            ConditionResult(
                condition="Active Backlogs",
                required=(
                    "0"
                    if backlog_limit == 0
                    else (f"<= {backlog_limit}" if backlog_limit is not None else "Missing")
                ),
                actual=str(backlogs) if backlogs is not None else "Missing",
                status="missing",
                policy_citations=backlog_policy_ids,
                record_citations=backlog_ids,
                detail="Missing authoritative backlog requirement or official student backlog record.",
            )
        )

    # Step 7: Determine missing evidence list.
    missing: list[str] = []
    if not policy_min_conflict and policy_min is None:
        missing.append(
            "authoritative final policy with minimum CGPA requirement"
            if not has_final_policy
            else "authoritative minimum CGPA requirement"
        )
    if not (policy_zero_conflict or policy_max_bl_conflict) and policy_zero is None and policy_max_bl is None:
        missing.append("authoritative active-backlog policy requirement")
    if not cgpa_conflict and cgpa is None:
        missing.append("official student CGPA record")
    if not backlog_conflict and backlog_limit is not None and backlogs is None:
        missing.append("official active-backlog count")

    # Step 8: Determine final decision + minimal citations + deterministic confidence.
    eligible_policy_sources: dict[str, list[str]] = {}
    eligible_record_sources: dict[str, list[str]] = {}
    if policy_min_ids and not policy_min_conflict:
        eligible_policy_sources["minimum_cgpa"] = policy_min_ids
    if backlog_limit is not None and backlog_policy_ids and not (policy_zero_conflict or policy_max_bl_conflict):
        eligible_policy_sources["backlog_policy"] = backlog_policy_ids
    elif policy_zero is False and policy_zero_ids:
        eligible_policy_sources["backlog_policy"] = policy_zero_ids

    if cgpa_ids and not cgpa_conflict:
        eligible_record_sources["cgpa"] = cgpa_ids
    if backlog_limit is not None and backlog_ids and not backlog_conflict:
        eligible_record_sources["active_backlogs"] = backlog_ids

    available_doc_ids = list(
        dict.fromkeys(policy_min_ids + backlog_policy_ids + cgpa_ids + backlog_ids)
    )

    if disqualifier_reasons:
        decision = "ineligible"
        citations = select_minimal_citations(
            decision="ineligible",
            disqualifier_pairs=disqualifier_pairs,
            eligible_policy_sources=eligible_policy_sources,
            eligible_record_sources=eligible_record_sources,
            conflict_doc_ids=conflict_doc_ids,
            available_doc_ids=available_doc_ids,
            doc_order=doc_order,
        )
        explanation = " ".join(disqualifier_reasons)
        # Missing evidence is still noted only as an unrelated note when disqualified?
        # Keep missing_evidence empty when clearly disqualified? Better: keep it accurate!
        # Wait: rule F says "proven disqualifying condition is sufficient to return ineligible, even if unrelated evidence is missing."
        out_missing = missing
        confidence = "medium" if (conflict_details or missing) else "high"

    elif conflict_details:
        decision = "insufficient_information"
        citations = select_minimal_citations(
            decision="insufficient_information",
            disqualifier_pairs=[],
            eligible_policy_sources=eligible_policy_sources,
            eligible_record_sources=eligible_record_sources,
            conflict_doc_ids=conflict_doc_ids,
            available_doc_ids=available_doc_ids,
            doc_order=doc_order,
        )
        explanation = (
            "Conflicting authoritative records of equal authority were found without an explicit "
            "official correction or supersession to resolve them."
        )
        out_missing = missing
        confidence = "low"

    elif missing:
        decision = "insufficient_information"
        citations = select_minimal_citations(
            decision="insufficient_information",
            disqualifier_pairs=[],
            eligible_policy_sources=eligible_policy_sources,
            eligible_record_sources=eligible_record_sources,
            conflict_doc_ids=[],
            available_doc_ids=available_doc_ids,
            doc_order=doc_order,
        )
        explanation = (
            "There is not enough authoritative evidence to verify every required eligibility condition. "
            f"Missing: {', '.join(missing)}."
        )
        out_missing = missing
        confidence = "medium" if available_doc_ids else "low"

    else:
        decision = "eligible"
        citations = select_minimal_citations(
            decision="eligible",
            disqualifier_pairs=[],
            eligible_policy_sources=eligible_policy_sources,
            eligible_record_sources=eligible_record_sources,
            conflict_doc_ids=[],
            available_doc_ids=available_doc_ids,
            doc_order=doc_order,
        )
        if backlog_limit == 0:
            explanation = (
                f"The student satisfies all official eligibility requirements: CGPA {cgpa:g} meets "
                f"the required minimum of {policy_min:g}, and the official record confirms zero active backlogs."
            )
        elif backlog_limit is not None:
            explanation = (
                f"The student satisfies all official eligibility requirements: CGPA {cgpa:g} meets "
                f"the required minimum of {policy_min:g}, and active backlogs ({backlogs}) are within the limit of {backlog_limit}."
            )
        else:
            explanation = (
                f"The student satisfies all official eligibility requirements: CGPA {cgpa:g} meets "
                f"the required minimum of {policy_min:g}, with no backlog restriction in the policy."
            )
        out_missing = []
        confidence = "high"

    # Step 9: Build complete per-document inspection breakdown & ignored_documents list.
    citation_set = set(citations)
    conflict_id_set = set(conflict_doc_ids)
    document_analyses: list[DocumentAnalysis] = []
    ignored_documents: list[str] = []

    for doc in docs:
        if doc.id in citation_set:
            doc_status: DocumentStatus = "cited"
            doc_reason = (
                "Selected in the minimal authoritative evidence set proving the decision."
            )
        elif doc.id in status_map:
            doc_status = status_map[doc.id]
            doc_reason = reason_map[doc.id]
            ignored_documents.append(doc.id)
        elif doc.id in conflict_id_set and decision == "insufficient_information":
            doc_status = "conflicting"
            doc_reason = "Part of an unresolved conflict between equal-authority documents."
            ignored_documents.append(doc.id)
        else:
            facts = non_null_facts(extracted_map.get(doc.id, {}))
            if not facts:
                doc_status = "ignored_irrelevant"
                doc_reason = (
                    "Ignored: authoritative document contained no facts relevant to the eligibility criteria."
                )
            else:
                doc_status = "active_unused"
                doc_reason = (
                    "Not cited: fact is already minimally proven by another selected authoritative document "
                    "or is not needed to prove the outcome."
                )
            ignored_documents.append(doc.id)

        document_analyses.append(
            DocumentAnalysis(
                id=doc.id,
                type=doc.type,
                title=doc.title,
                filename=doc.filename,
                issued_at=doc.issued_at,
                authority_tier=tier_map[doc.id],
                status=doc_status,
                reason=doc_reason,
                extracted_facts=non_null_facts(extracted_map.get(doc.id, {})),
                extraction_method=method_map.get(doc.id, "deterministic"),
                corrects=doc.corrects,
                supersedes=doc.supersedes,
                prompt_injection_detected=injection_map[doc.id],
                text_preview=_text_preview(doc.text),
            )
        )

    ai_mode = "hybrid_llm" if used_llm else get_ai_mode()
    analyzed_at = datetime.now(timezone.utc).isoformat()

    return ContextWarResponse(
        case_id=request.case_id,
        decision=decision,
        citations=citations,
        explanation=explanation,
        missing_evidence=out_missing,
        conflicts=conflict_messages,
        ignored_documents=ignored_documents,
        confidence=confidence,
        question=request.question,
        conflict_details=conflict_details,
        document_analyses=document_analyses,
        audit_trail=audit_trail,
        conditions=conditions,
        ai_mode=ai_mode,
        analyzed_at=analyzed_at,
    )
