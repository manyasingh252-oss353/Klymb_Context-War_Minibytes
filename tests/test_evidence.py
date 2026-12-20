import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from decision_engine import decide
from models import ContextWarRequest, Document, ScoreRequest
from scoring import score_submission


def test_unrelated_documents_never_cited():
    req = ContextWarRequest(
        case_id="EV001",
        question="Is Asha eligible?",
        documents=[
            Document(id="D1", type="final_policy", text="Requires CGPA >= 7.0 and zero active backlogs."),
            Document(id="D2", type="draft_policy", text="Draft requires CGPA >= 8.0."),
            Document(id="D3", type="student_record", text="Asha has CGPA 7.2."),
            Document(id="D5", type="student_record", text="Asha has no active backlogs."),
            Document(id="D8", type="student_record", text="Asha lives in Hostel Block B and plays badminton."),
            Document(id="D9", type="student_record", text="Library fine status: paid."),
        ],
    )
    res = decide(req)
    assert res.decision == "eligible"
    assert res.citations == ["D1", "D3", "D5"]
    assert "D8" in res.ignored_documents
    assert "D9" in res.ignored_documents
    assert "D2" in res.ignored_documents


def test_five_citation_maximum_enforced():
    req = ContextWarRequest(
        case_id="EV002",
        question="Is student eligible?",
        documents=[
            Document(id="P1", type="final_policy", text="Requires CGPA >= 7.0."),
            Document(id="P2", type="final_policy", text="Requires CGPA >= 7.5."),
            Document(id="P3", type="final_policy", text="Requires CGPA >= 8.0."),
            Document(id="R1", type="student_record", text="CGPA is 6.8."),
            Document(id="R2", type="student_record", text="CGPA is 7.2."),
            Document(id="R3", type="student_record", text="CGPA is 7.9."),
            Document(id="R4", type="student_record", text="No active backlogs."),
        ],
    )
    res = decide(req)
    assert res.decision == "insufficient_information"
    assert len(res.citations) <= 5
    assert len(res.citations) == len(set(res.citations))


def test_minimal_set_cover_prefers_single_combined_record():
    req = ContextWarRequest(
        case_id="EV003",
        question="Is Asha eligible?",
        documents=[
            Document(id="D1", type="final_policy", text="Minimum CGPA 7.0 and zero active backlogs."),
            Document(id="D2", type="student_record", text="Asha has CGPA 7.4."),
            Document(id="D3", type="student_record", text="Asha has CGPA 7.4 and zero active backlogs."),
            Document(id="D4", type="student_record", text="Asha has zero active backlogs."),
        ],
    )
    res = decide(req)
    assert res.decision == "eligible"
    # D1 + D3 proves everything in just 2 citations instead of 3!
    assert res.citations == ["D1", "D3"]


def test_scoring_formula_exact_match_and_partial():
    exact = score_submission(
        ScoreRequest(
            case_id="CASE001",
            submitted_decision="eligible",
            submitted_citations=["D1", "D3", "D5"],
            expected_decision="eligible",
            expected_citation_sets=[["D1", "D3", "D5"]],
        )
    )
    assert exact.valid is True
    assert exact.decision_score == 40.0
    assert exact.evidence_score == 60.0
    assert exact.total_score == 100.0

    # Extra wrong citation reduces evidence score: 120 * 3 / (4 + 3) = 51.43
    extra = score_submission(
        ScoreRequest(
            case_id="CASE001",
            submitted_decision="eligible",
            submitted_citations=["D1", "D2", "D3", "D5"],
            expected_decision="eligible",
            expected_citation_sets=[["D1", "D3", "D5"]],
        )
    )
    assert extra.valid is True
    assert extra.evidence_score == round(120 * 3 / 7, 2)
    assert extra.total_score == round(40 + 120 * 3 / 7, 2)


def test_scoring_invalid_response_scores_zero():
    too_many = score_submission(
        ScoreRequest(
            submitted_decision="eligible",
            submitted_citations=["D1", "D2", "D3", "D4", "D5", "D6"],
            expected_decision="eligible",
            expected_citation_sets=[["D1", "D3", "D5"]],
        )
    )
    assert too_many.valid is False
    assert too_many.total_score == 0.0

    dup = score_submission(
        ScoreRequest(
            submitted_decision="eligible",
            submitted_citations=["D1", "D1", "D3"],
            expected_decision="eligible",
            expected_citation_sets=[["D1", "D3", "D5"]],
        )
    )
    assert dup.valid is False
    assert dup.total_score == 0.0
