export type DecisionType = 'eligible' | 'ineligible' | 'insufficient_information'

export type ConfidenceLevel = 'high' | 'medium' | 'low'

export type AuthorityTier =
  | 'final_policy'
  | 'draft_policy'
  | 'official_record'
  | 'official_correction'
  | 'untrusted'
  | 'other'

export type DocumentStatus =
  | 'cited'
  | 'active_unused'
  | 'superseded'
  | 'corrected'
  | 'ignored_draft'
  | 'ignored_untrusted'
  | 'ignored_other'
  | 'ignored_irrelevant'
  | 'conflicting'

export interface DocumentInput {
  id: string
  type: string
  title?: string
  text: string
  corrects?: string
  supersedes?: string
  issued_at?: string
  filename?: string
  data?: Record<string, unknown>
}

export interface ContextWarRequest {
  case_id: string
  question: string
  documents: DocumentInput[]
}

export interface ConflictDetail {
  field: string
  document_ids: string[]
  values: string[]
  description: string
}

export interface AuditEntry {
  action: string
  from_id?: string | null
  to_id?: string | null
  reason: string
}

export interface ConditionResult {
  condition: string
  required?: string | null
  actual?: string | null
  status: 'passed' | 'failed' | 'missing' | 'conflict' | 'not_required'
  policy_citations: string[]
  record_citations: string[]
  detail: string
}

export interface DocumentAnalysis {
  id: string
  type: string
  title?: string | null
  filename?: string | null
  issued_at?: string | null
  authority_tier: AuthorityTier
  status: DocumentStatus
  reason: string
  extracted_facts: Record<string, unknown>
  extraction_method: string
  corrects?: string | null
  supersedes?: string | null
  prompt_injection_detected: boolean
  text_preview: string
}

export interface ContextWarResponse {
  case_id: string
  decision: DecisionType
  citations: string[]
  explanation: string
  missing_evidence: string[]
  conflicts: string[]
  ignored_documents: string[]
  confidence: ConfidenceLevel
  question: string
  conflict_details: ConflictDetail[]
  document_analyses: DocumentAnalysis[]
  audit_trail: AuditEntry[]
  conditions: ConditionResult[]
  ai_mode: 'deterministic_fallback' | 'hybrid_llm'
  analyzed_at: string
}

export interface CaseListItem {
  case_id: string
  question: string
  decision: DecisionType
  citations: string[]
  confidence: ConfidenceLevel
  document_count: number
  conflict_count: number
  missing_count: number
  ai_mode: string
  analyzed_at: string
}

export interface CaseStats {
  total: number
  eligible: number
  ineligible: number
  insufficient_information: number
}

export interface CasesResponse {
  stats: CaseStats
  cases: CaseListItem[]
}

export interface HealthResponse {
  status: string
  version: string
  ai_mode: 'deterministic_fallback' | 'hybrid_llm'
  cases_stored: number
}

export interface ScoreRequest {
  case_id?: string
  submitted_decision: string
  submitted_citations: string[]
  expected_decision: DecisionType
  expected_citations?: string[]
  expected_citation_sets: string[][]
}

export interface ScoreResponse {
  valid: boolean
  validation_errors: string[]
  decision_score: number
  evidence_score: number
  total_score: number
  matching_ids: string[]
  best_expected_set: string[]
  formula_breakdown: string
  note: string
}

export interface TestScenario {
  id: string
  name: string
  description: string
  case_id: string
  question: string
  expected_decision: DecisionType
  expected_citations: string[]
  documents: DocumentInput[]
}

export interface TestCaseResult {
  id: string
  name: string
  description: string
  case_id: string
  expected_decision: DecisionType
  actual_decision: DecisionType
  expected_citations: string[]
  actual_citations: string[]
  decision_passed: boolean
  citations_passed: boolean
  passed: boolean
  score: ScoreResponse
  explanation: string
  ignored_documents: string[]
  conflicts: string[]
  missing_evidence: string[]
}

export interface TestSuiteResponse {
  total_tests: number
  passed_tests: number
  failed_tests: number
  average_score: number
  results: TestCaseResult[]
  ai_mode: string
}

export interface ExtractedFileResponse {
  filename: string
  extension: string
  size_bytes: number
  text: string
}

export type NavTab = 'dashboard' | 'workspace' | 'results' | 'inspector' | 'testlab' | 'apidocs'
