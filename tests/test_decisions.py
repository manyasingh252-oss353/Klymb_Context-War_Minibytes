import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from decision_engine import decide
from models import ContextWarRequest, Document


def _make_req(case_id: str, docs: list[dict], question: str = "Is the student eligible?") -> ContextWarRequest:
    return ContextWarRequest(
        case_id=case_id,
        question=question,
        documents=[Document(**d) for d in docs],
    )


def _demo_docs():
    return [
        {
            "id": "D1",
            "type": "final_policy",
            "text": "Nexa requires a CGPA of at least 7.0 and zero active backlogs.",
        },
        {
            "id": "D2",
            "type": "draft_policy",
            "text": "Draft policy: minimum CGPA 7.5.",
        },
        {
            "id": "D3",
            "type": "student_record",
            "text": "Asha has a CGPA of 7.2.",
        },
        {
            "id": "D5",
            "type": "student_record",
            "text": "Asha has no active backlogs.",
        },
    ]


def test_demo_case_eligible():
    res = decide(_make_req("CASE001", _demo_docs(), "Is Asha eligible for Nexa?"))
    assert res.decision == "eligible"
    assert res.citations == ["D1", "D3", "D5"]
    assert res.missing_evidence == []
    assert res.conflicts == []
    assert res.ignored_documents == ["D2"]
    assert res.confidence == "high"


def test_cgpa_below_minimum_ineligible():
    docs = _demo_docs()
    docs[2]["text"] = "Asha has a CGPA of 6.4."
    res = decide(_make_req("CASE_LOW_CGPA", docs))
    assert res.decision == "ineligible"
    assert res.citations == ["D1", "D3"]
    assert res.confidence == "high"


def test_active_backlog_ineligible():
    docs = _demo_docs()
    docs[3]["text"] = "Asha has 1 active backlog."
    res = decide(_make_req("CASE_BACKLOG", docs))
    assert res.decision == "ineligible"
    assert res.citations == ["D1", "D5"]
    assert res.confidence == "high"


def test_active_backlog_ineligible_even_with_missing_cgpa():
    docs = [d for d in _demo_docs() if d["id"] != "D3"]
    docs[-1]["text"] = "Asha has 2 active backlogs."
    res = decide(_make_req("CASE_DISQ_MISSING", docs))
    assert res.decision == "ineligible"
    assert res.citations == ["D1", "D5"]
    assert res.confidence == "medium"


def test_missing_cgpa_insufficient_information():
    docs = [d for d in _demo_docs() if d["id"] != "D3"]
    res = decide(_make_req("CASE_NO_CGPA", docs))
    assert res.decision == "insufficient_information"
    assert any("cgpa" in m.lower() for m in res.missing_evidence)


def test_missing_backlog_evidence_insufficient_information():
    docs = [d for d in _demo_docs() if d["id"] != "D5"]
    res = decide(_make_req("CASE_NO_BL", docs))
    assert res.decision == "insufficient_information"
    assert any("backlog" in m.lower() for m in res.missing_evidence)


def test_one_changed_fact_reverses_decision():
    docs_pass = _demo_docs()
    res_pass = decide(_make_req("CASE_FLIP_1", docs_pass))
    assert res_pass.decision == "eligible"

    docs_fail = _demo_docs()
    docs_fail[2]["text"] = "Asha has a CGPA of 6.9."
    res_fail = decide(_make_req("CASE_FLIP_2", docs_fail))
    assert res_fail.decision == "ineligible"
    assert res_fail.citations == ["D1", "D3"]


def test_draft_only_policy_is_insufficient():
    docs = [
        {"id": "D2", "type": "draft_policy", "text": "Draft policy: minimum CGPA 7.0 and zero active backlogs."},
        {"id": "D3", "type": "student_record", "text": "Asha has a CGPA of 7.5."},
        {"id": "D5", "type": "student_record", "text": "Asha has zero active backlogs."},
    ]
    res = decide(_make_req("CASE_DRAFT_ONLY", docs))
    assert res.decision == "insufficient_information"
    assert "D2" in res.ignored_documents


def test_equal_authority_conflict_returns_insufficient():
    docs = _demo_docs()
    docs.append({
        "id": "D4",
        "type": "student_record",
        "text": "Official portal export: Asha has a CGPA of 6.5.",
    })
    res = decide(_make_req("CASE_CONFLICT", docs))
    assert res.decision == "insufficient_information"
    assert len(res.conflicts) == 1
    assert "D3" in res.citations and "D4" in res.citations
    assert res.confidence == "low"
