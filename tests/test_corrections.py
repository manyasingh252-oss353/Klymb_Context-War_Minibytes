import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from decision_engine import decide
from models import ContextWarRequest, Document


def test_official_correction_overrides_previous_record():
    req = ContextWarRequest(
        case_id="CORR001",
        question="Is Vikram eligible after re-evaluation?",
        documents=[
            Document(id="D1", type="final_policy", text="Minimum CGPA 7.0 and zero active backlogs."),
            Document(id="D3", type="student_record", text="Vikram has a CGPA of 6.4."),
            Document(id="D5", type="student_record", text="Vikram has zero active backlogs."),
            Document(
                id="D7",
                type="official_correction",
                corrects="D3",
                text="Official correction: Vikram's CGPA is revised to 7.4.",
            ),
        ],
    )
    res = decide(req)
    assert res.decision == "eligible"
    assert res.citations == ["D1", "D5", "D7"]
    assert "D3" in res.ignored_documents
    assert res.conflicts == []
    assert any(e.action == "official_correction_applied" and e.to_id == "D3" for e in res.audit_trail)


def test_official_policy_supersession_replaces_old_version():
    req = ContextWarRequest(
        case_id="CORR002",
        question="Is Rohan eligible?",
        documents=[
            Document(id="D1", type="final_policy", text="Policy v1: CGPA >= 8.0 and zero active backlogs."),
            Document(
                id="D2",
                type="final_policy",
                supersedes="D1",
                text="Policy v2: CGPA >= 7.0 and zero active backlogs.",
            ),
            Document(id="D3", type="student_record", text="Rohan has CGPA 7.4."),
            Document(id="D4", type="student_record", text="Rohan has no active backlogs."),
        ],
    )
    res = decide(req)
    assert res.decision == "eligible"
    assert res.citations == ["D2", "D3", "D4"]
    assert "D1" in res.ignored_documents
    assert res.conflicts == []


def test_chained_corrections_keep_only_latest():
    req = ContextWarRequest(
        case_id="CORR003",
        question="Is Nia eligible?",
        documents=[
            Document(id="D1", type="final_policy", text="Minimum CGPA 7.0 and zero active backlogs."),
            Document(id="D3", type="student_record", text="Nia has CGPA 6.0."),
            Document(id="D4", type="official_correction", corrects="D3", text="Corrected CGPA is 6.8."),
            Document(id="D5", type="official_correction", corrects="D4", text="Final corrected CGPA is 7.5."),
            Document(id="D6", type="student_record", text="Nia has zero active backlogs."),
        ],
    )
    res = decide(req)
    assert res.decision == "eligible"
    assert res.citations == ["D1", "D5", "D6"]
    assert "D3" in res.ignored_documents
    assert "D4" in res.ignored_documents
