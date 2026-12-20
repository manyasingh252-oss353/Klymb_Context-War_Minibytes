from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from ai_extractor import get_ai_mode
from decision_engine import decide
from file_processor import read_and_extract_upload, sanitize_case_id
from models import (
    CaseListItem,
    CasesResponse,
    CaseStats,
    ContextWarRequest,
    ContextWarResponse,
    Document,
    ScoreRequest,
    ScoreResponse,
    TestCaseResult,
    TestSuiteResponse,
)
from scoring import score_submission
from test_cases import SCENARIOS

# Load root .env if present (never commit real secrets)
ROOT_DIR = Path(__file__).resolve().parents[1]
load_dotenv(ROOT_DIR / ".env", override=False)

STORAGE_DIR = Path(__file__).resolve().parent / "storage"
CASES_FILE = STORAGE_DIR / "cases.json"

app = FastAPI(
    title="ProofCheck API",
    description="Context War AI Agent — Evidence-based student eligibility verification",
    version="2.0.0",
)

# Configure CORS from env; default allows local Vite dev servers.
_raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
)
ALLOWED_ORIGINS = [origin.strip() for origin in _raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _load_cases() -> dict[str, dict[str, Any]]:
    try:
        if CASES_FILE.exists():
            data = json.loads(CASES_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
    except Exception:
        pass
    return {}


def _save_cases(cases: dict[str, dict[str, Any]]) -> None:
    try:
        STORAGE_DIR.mkdir(parents=True, exist_ok=True)
        CASES_FILE.write_text(json.dumps(cases, indent=2), encoding="utf-8")
    except Exception:
        # Don't fail API calls if disk is read-only (e.g., ephemeral host)
        pass


_CASE_STORE: dict[str, dict[str, Any]] = _load_cases()


def _store_case(response: ContextWarResponse, doc_count: int) -> None:
    key = sanitize_case_id(response.case_id)
    payload = response.model_dump()
    payload["_document_count"] = doc_count
    _CASE_STORE[key] = payload
    _save_cases(_CASE_STORE)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_, exc: RequestValidationError):
    messages = []
    for err in exc.errors():
        loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
        msg = err.get("msg", "Invalid input.")
        messages.append(f"{loc}: {msg}" if loc else msg)
    return JSONResponse(
        status_code=422,
        content={
            "error": "validation_error",
            "detail": "; ".join(messages) if messages else "Invalid request payload.",
            "errors": messages,
        },
    )


@app.exception_handler(Exception)
async def generic_exception_handler(_, __):
    return JSONResponse(
        status_code=500,
        content={
            "error": "internal_server_error",
            "detail": "An unexpected error occurred while processing the request.",
        },
    )


@app.get("/")
def home():
    return {
        "name": "ProofCheck API",
        "tagline": "Every Decision. Backed by Proof.",
        "version": "2.0.0",
        "ai_mode": get_ai_mode(),
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "version": "2.0.0",
        "ai_mode": get_ai_mode(),
        "cases_stored": len(_CASE_STORE),
    }


@app.post("/api/context-war", response_model=ContextWarResponse)
def context_war(request: ContextWarRequest):
    result = decide(request)
    _store_case(result, len(request.documents))
    return result


@app.post("/api/extract-file")
async def extract_file(file: UploadFile = File(...)):
    """Validate, sanitize, and extract text from a single TXT, PDF, or DOCX file."""
    return await read_and_extract_upload(file)


@app.post("/api/context-war/upload", response_model=ContextWarResponse)
async def context_war_upload(
    case_id: str = Form(...),
    question: str = Form(...),
    documents_json: str = Form("[]"),
    files: list[UploadFile] = File(default=[]),
    file_types_json: str = Form("[]"),
    file_ids_json: str = Form("[]"),
):
    """Analyze a case combining JSON documents and uploaded TXT/PDF/DOCX files."""
    try:
        raw_docs = json.loads(documents_json) if documents_json else []
        if not isinstance(raw_docs, list):
            raise ValueError("documents_json must be a JSON array.")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid documents_json: {exc}") from exc

    try:
        file_types = json.loads(file_types_json) if file_types_json else []
        file_ids = json.loads(file_ids_json) if file_ids_json else []
    except Exception:
        file_types = []
        file_ids = []

    docs: list[Document] = [Document(**item) for item in raw_docs]

    for idx, upload in enumerate(files):
        extracted = await read_and_extract_upload(upload)
        doc_id = (
            file_ids[idx].strip()
            if idx < len(file_ids) and isinstance(file_ids[idx], str) and file_ids[idx].strip()
            else f"U{idx + 1}"
        )
        doc_type = (
            file_types[idx].strip()
            if idx < len(file_types) and isinstance(file_types[idx], str) and file_types[idx].strip()
            else "student_record"
        )
        docs.append(
            Document(
                id=doc_id,
                type=doc_type,
                title=str(extracted["filename"]),
                filename=str(extracted["filename"]),
                text=str(extracted["text"]),
            )
        )

    if not docs:
        raise HTTPException(
            status_code=400,
            detail="Please provide at least one document or upload a file.",
        )

    request = ContextWarRequest(case_id=case_id, question=question, documents=docs)
    result = decide(request)
    _store_case(result, len(request.documents))
    return result


@app.get("/api/cases", response_model=CasesResponse)
def list_cases():
    items: list[CaseListItem] = []
    counts = {"eligible": 0, "ineligible": 0, "insufficient_information": 0}

    for entry in _CASE_STORE.values():
        dec = entry.get("decision", "insufficient_information")
        if dec in counts:
            counts[dec] += 1
        items.append(
            CaseListItem(
                case_id=entry["case_id"],
                question=entry.get("question", ""),
                decision=dec,
                citations=entry.get("citations", []),
                confidence=entry.get("confidence", "low"),
                document_count=entry.get("_document_count", len(entry.get("document_analyses", []))),
                conflict_count=len(entry.get("conflicts", [])),
                missing_count=len(entry.get("missing_evidence", [])),
                ai_mode=entry.get("ai_mode", "deterministic_fallback"),
                analyzed_at=entry.get("analyzed_at", ""),
            )
        )

    items.sort(key=lambda c: c.analyzed_at or "", reverse=True)
    return CasesResponse(
        stats=CaseStats(
            total=len(items),
            eligible=counts["eligible"],
            ineligible=counts["ineligible"],
            insufficient_information=counts["insufficient_information"],
        ),
        cases=items,
    )


@app.get("/api/cases/{case_id}", response_model=ContextWarResponse)
def get_case(case_id: str):
    key = sanitize_case_id(case_id)
    entry = _CASE_STORE.get(key)
    if not entry:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' was not found.")
    clean = {k: v for k, v in entry.items() if not k.startswith("_")}
    return ContextWarResponse(**clean)


@app.delete("/api/cases/{case_id}")
def delete_case(case_id: str):
    key = sanitize_case_id(case_id)
    if key not in _CASE_STORE:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' was not found.")
    del _CASE_STORE[key]
    _save_cases(_CASE_STORE)
    return {"deleted": True, "case_id": case_id}


@app.get("/api/test-scenarios")
def get_test_scenarios():
    """Return full built-in Test Laboratory scenario payloads."""
    return {"scenarios": SCENARIOS}


@app.post("/api/test-suite", response_model=TestSuiteResponse)
def run_test_suite():
    """Execute all built-in Test Laboratory scenarios against the live decision engine."""
    results: list[TestCaseResult] = []
    passed_count = 0
    total_score_sum = 0.0

    for scenario in SCENARIOS:
        req = ContextWarRequest(
            case_id=scenario["case_id"],
            question=scenario["question"],
            documents=[Document(**d) for d in scenario["documents"]],
        )
        res = decide(req)

        score = score_submission(
            ScoreRequest(
                case_id=scenario["case_id"],
                submitted_decision=res.decision,
                submitted_citations=res.citations,
                expected_decision=scenario["expected_decision"],
                expected_citation_sets=[scenario["expected_citations"]],
            )
        )
        decision_passed = res.decision == scenario["expected_decision"]
        citations_passed = set(res.citations) == set(scenario["expected_citations"])
        passed = decision_passed and citations_passed
        if passed:
            passed_count += 1
        total_score_sum += score.total_score

        results.append(
            TestCaseResult(
                id=scenario["id"],
                name=scenario["name"],
                description=scenario["description"],
                case_id=scenario["case_id"],
                expected_decision=scenario["expected_decision"],
                actual_decision=res.decision,
                expected_citations=scenario["expected_citations"],
                actual_citations=res.citations,
                decision_passed=decision_passed,
                citations_passed=citations_passed,
                passed=passed,
                score=score,
                explanation=res.explanation,
                ignored_documents=res.ignored_documents,
                conflicts=res.conflicts,
                missing_evidence=res.missing_evidence,
            )
        )

    total_tests = len(results)
    avg = round(total_score_sum / total_tests, 2) if total_tests else 0.0
    return TestSuiteResponse(
        total_tests=total_tests,
        passed_tests=passed_count,
        failed_tests=total_tests - passed_count,
        average_score=avg,
        results=results,
        ai_mode=get_ai_mode(),
    )


@app.post("/api/score", response_model=ScoreResponse)
def score_endpoint(req: ScoreRequest):
    """Score a submitted decision + citation list against judge-supplied ground truth."""
    return score_submission(req)
