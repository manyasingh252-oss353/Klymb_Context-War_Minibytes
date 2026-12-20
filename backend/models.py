from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


DecisionType = Literal["eligible", "ineligible", "insufficient_information"]
ConfidenceLevel = Literal["high", "medium", "low"]
AuthorityTier = Literal[
    "final_policy",
    "draft_policy",
    "official_record",
    "official_correction",
    "untrusted",
    "other",
]
DocumentStatus = Literal[
    "cited",
    "active_unused",
    "superseded",
    "corrected",
    "ignored_draft",
    "ignored_untrusted",
    "ignored_other",
    "ignored_irrelevant",
    "conflicting",
]


class Document(BaseModel):
    model_config = ConfigDict(extra="allow")

    id: str = Field(min_length=1, max_length=80)
    text: str = Field(default="", max_length=20000)
    type: str = Field(
        min_length=1,
        max_length=80,
        description=(
            "Examples: final_policy, draft_policy, student_record, "
            "official_correction, message, email"
        ),
    )
    title: str | None = Field(default=None, max_length=200)
    issued_at: str | None = Field(default=None, max_length=100)
    corrects: str | None = Field(default=None, max_length=80)
    supersedes: str | None = Field(default=None, max_length=80)
    source: str | None = Field(default=None, max_length=200)
    filename: str | None = Field(default=None, max_length=255)
    data: dict[str, Any] = Field(default_factory=dict)

    @field_validator("id", "type")
    @classmethod
    def strip_required_strings(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        return cleaned

    @field_validator("corrects", "supersedes")
    @classmethod
    def strip_optional_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ContextWarRequest(BaseModel):
    case_id: str = Field(min_length=1, max_length=100)
    question: str = Field(min_length=1, max_length=2000)
    documents: list[Document] = Field(min_length=1, max_length=100)

    @field_validator("case_id", "question")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        return cleaned

    @field_validator("documents")
    @classmethod
    def unique_document_ids(cls, docs: list[Document]) -> list[Document]:
        seen: set[str] = set()
        duplicates: list[str] = []
        for doc in docs:
            if doc.id in seen:
                duplicates.append(doc.id)
            seen.add(doc.id)
        if duplicates:
            dup_list = ", ".join(sorted(set(duplicates)))
            raise ValueError(f"Document IDs must be unique. Duplicate ID(s): {dup_list}.")
        return docs


class ConflictDetail(BaseModel):
    field: str
    document_ids: list[str]
    values: list[str]
    description: str


class AuditEntry(BaseModel):
    action: str
    from_id: str | None = None
    to_id: str | None = None
    reason: str


class ConditionResult(BaseModel):
    condition: str
    required: str | None = None
    actual: str | None = None
    status: Literal["passed", "failed", "missing", "conflict", "not_required"]
    policy_citations: list[str] = Field(default_factory=list)
    record_citations: list[str] = Field(default_factory=list)
    detail: str = ""


class DocumentAnalysis(BaseModel):
    id: str
    type: str
    title: str | None = None
    filename: str | None = None
    issued_at: str | None = None
    authority_tier: AuthorityTier
    status: DocumentStatus
    reason: str
    extracted_facts: dict[str, Any] = Field(default_factory=dict)
    extraction_method: str = "deterministic"
    corrects: str | None = None
    supersedes: str | None = None
    prompt_injection_detected: bool = False
    text_preview: str = ""


class ContextWarResponse(BaseModel):
    case_id: str
    decision: DecisionType
    citations: list[str] = Field(default_factory=list, max_length=5)
    explanation: str
    missing_evidence: list[str] = Field(default_factory=list)
    conflicts: list[str] = Field(default_factory=list)
    ignored_documents: list[str] = Field(default_factory=list)
    confidence: ConfidenceLevel
    # Rich metadata for UI inspection and audit trail
    question: str = ""
    conflict_details: list[ConflictDetail] = Field(default_factory=list)
    document_analyses: list[DocumentAnalysis] = Field(default_factory=list)
    audit_trail: list[AuditEntry] = Field(default_factory=list)
    conditions: list[ConditionResult] = Field(default_factory=list)
    ai_mode: Literal["deterministic_fallback", "hybrid_llm"] = "deterministic_fallback"
    analyzed_at: str = ""


class CaseListItem(BaseModel):
    case_id: str
    question: str
    decision: DecisionType
    citations: list[str]
    confidence: ConfidenceLevel
    document_count: int
    conflict_count: int
    missing_count: int
    ai_mode: str
    analyzed_at: str


class CaseStats(BaseModel):
    total: int
    eligible: int
    ineligible: int
    insufficient_information: int


class CasesResponse(BaseModel):
    stats: CaseStats
    cases: list[CaseListItem]


class ScoreRequest(BaseModel):
    case_id: str | None = None
    submitted_decision: str | None = None
    submitted_citations: list[str] = Field(default_factory=list)
    expected_decision: DecisionType
    expected_citations: list[str] | None = None
    expected_citation_sets: list[list[str]] = Field(default_factory=list)


class ScoreResponse(BaseModel):
    valid: bool
    validation_errors: list[str] = Field(default_factory=list)
    decision_score: float = 0.0
    evidence_score: float = 0.0
    total_score: float = 0.0
    matching_ids: list[str] = Field(default_factory=list)
    best_expected_set: list[str] = Field(default_factory=list)
    formula_breakdown: str = ""
    note: str = (
        "Official hackathon evaluation requires the judge's ground-truth expected "
        "evidence set. ProofCheck never invents official expected citations."
    )


class TestCaseResult(BaseModel):
    id: str
    name: str
    description: str
    case_id: str
    expected_decision: DecisionType
    actual_decision: DecisionType
    expected_citations: list[str]
    actual_citations: list[str]
    decision_passed: bool
    citations_passed: bool
    passed: bool
    score: ScoreResponse
    explanation: str
    ignored_documents: list[str] = Field(default_factory=list)
    conflicts: list[str] = Field(default_factory=list)
    missing_evidence: list[str] = Field(default_factory=list)


class TestSuiteResponse(BaseModel):
    total_tests: int
    passed_tests: int
    failed_tests: int
    average_score: float
    results: list[TestCaseResult]
    ai_mode: str
