"""
Minimal evidence selection algorithm for ProofCheck (Context War).

Goal: return the SMALLEST possible set of authoritative document IDs that
proves the decision, with:
- No duplicates
- At most 5 citations
- Never citing irrelevant, untrusted, superseded, corrected, or overridden draft docs
"""
from __future__ import annotations

from itertools import combinations
from typing import Iterable

MAX_CITATIONS = 5


def _dedupe_cap(ids: Iterable[str], limit: int = MAX_CITATIONS) -> list[str]:
    result: list[str] = []
    seen: set[str] = set()
    for doc_id in ids:
        if doc_id and doc_id not in seen:
            seen.add(doc_id)
            result.append(doc_id)
            if len(result) >= limit:
                break
    return result


def minimum_set_cover(
    required_facts: list[str],
    fact_sources: dict[str, list[str]],
    preferred_order: list[str] | None = None,
) -> list[str]:
    """
    Find the smallest subset of document IDs covering all `required_facts`.

    `fact_sources` maps fact_name -> list of authoritative doc IDs that establish it.
    Uses exact search for small sets (typical hackathon cases) and deterministic
    greedy fallback for larger sets. Tie-breaks by `preferred_order`.
    """
    needed = [f for f in required_facts if fact_sources.get(f)]
    if not needed:
        return []

    order_rank = {doc_id: idx for idx, doc_id in enumerate(preferred_order or [])}

    # Build doc -> covered facts map
    doc_covers: dict[str, set[str]] = {}
    all_docs: list[str] = []
    for fact in needed:
        for doc_id in fact_sources[fact]:
            if doc_id not in doc_covers:
                doc_covers[doc_id] = set()
                all_docs.append(doc_id)
            doc_covers[doc_id].add(fact)

    all_docs.sort(key=lambda d: (-len(doc_covers[d]), order_rank.get(d, 10_000)))
    target = set(needed)

    # Exact minimum cover when search space is small
    if len(all_docs) <= 16:
        for size in range(1, min(len(all_docs), MAX_CITATIONS) + 1):
            best_combo: tuple[str, ...] | None = None
            best_rank: tuple[int, ...] | None = None
            for combo in combinations(all_docs, size):
                covered: set[str] = set()
                for doc_id in combo:
                    covered |= doc_covers[doc_id]
                if covered == target:
                    rank = tuple(order_rank.get(d, 10_000) for d in combo)
                    if best_rank is None or rank < best_rank:
                        best_rank = rank
                        best_combo = combo
            if best_combo is not None:
                return _dedupe_cap(sorted(best_combo, key=lambda d: order_rank.get(d, 10_000)))

    # Greedy fallback
    uncovered = set(target)
    chosen: list[str] = []
    while uncovered and len(chosen) < MAX_CITATIONS:
        best_doc = max(
            (d for d in all_docs if d not in chosen),
            key=lambda d: (len(doc_covers[d] & uncovered), -order_rank.get(d, 10_000)),
            default=None,
        )
        if best_doc is None or not (doc_covers[best_doc] & uncovered):
            break
        chosen.append(best_doc)
        uncovered -= doc_covers[best_doc]

    chosen.sort(key=lambda d: order_rank.get(d, 10_000))
    return _dedupe_cap(chosen)


def select_minimal_citations(
    decision: str,
    disqualifier_pairs: list[tuple[list[str], list[str]]],
    eligible_policy_sources: dict[str, list[str]],
    eligible_record_sources: dict[str, list[str]],
    conflict_doc_ids: list[str],
    available_doc_ids: list[str],
    doc_order: list[str],
) -> list[str]:
    """
    Select minimal citations according to decision outcome:
    - eligible: smallest cover of required policy facts + smallest cover of required student facts
    - ineligible: smallest cover proving at least one disqualifier (policy + record)
    - insufficient_information: conflicting authoritative IDs first, then relevant established evidence
    """
    order_rank = {doc_id: idx for idx, doc_id in enumerate(doc_order)}

    if decision == "ineligible":
        # Pick the disqualifier pair yielding the smallest combined citation set.
        best_set: list[str] | None = None
        for policy_ids, record_ids in disqualifier_pairs:
            p_pick = [sorted(policy_ids, key=lambda d: order_rank.get(d, 10_000))[0]] if policy_ids else []
            r_pick = [sorted(record_ids, key=lambda d: order_rank.get(d, 10_000))[0]] if record_ids else []
            candidate = _dedupe_cap(p_pick + r_pick)
            if best_set is None or len(candidate) < len(best_set):
                best_set = candidate
        if best_set:
            return best_set
        return _dedupe_cap(available_doc_ids)

    if decision == "eligible":
        policy_cover = minimum_set_cover(
            list(eligible_policy_sources.keys()),
            eligible_policy_sources,
            preferred_order=doc_order,
        )
        record_cover = minimum_set_cover(
            list(eligible_record_sources.keys()),
            eligible_record_sources,
            preferred_order=doc_order,
        )
        combined = _dedupe_cap(policy_cover + record_cover)
        # Preserve document submission order for readability (e.g. D1, D3, D5)
        combined.sort(key=lambda d: order_rank.get(d, 10_000))
        return combined

    # insufficient_information: conflicts have highest priority so the judge sees why it stalled
    ordered_conflicts = sorted(
        list(dict.fromkeys(conflict_doc_ids)),
        key=lambda d: order_rank.get(d, 10_000),
    )
    ordered_available = sorted(
        list(dict.fromkeys(available_doc_ids)),
        key=lambda d: order_rank.get(d, 10_000),
    )
    return _dedupe_cap(ordered_conflicts + ordered_available)
