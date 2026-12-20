import type {
  CasesResponse,
  ContextWarRequest,
  ContextWarResponse,
  ExtractedFileResponse,
  HealthResponse,
  ScoreRequest,
  ScoreResponse,
  TestScenario,
  TestSuiteResponse,
} from '../types/proofcheck'

const DEFAULT_API_URL = import.meta.env.PROD
  ? 'https://proofcheck-backend.onrender.com'
  : 'http://127.0.0.1:8000'

export const API_BASE_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, '')

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (typeof data?.detail === 'string') {
        message = data.detail
      } else if (Array.isArray(data?.errors) && data.errors.length > 0) {
        message = data.errors.join('; ')
      } else if (typeof data?.error === 'string') {
        message = data.error
      }
    } catch {
      // ignore json parse errors
    }
    throw new Error(message)
  }
  return res.json() as Promise<T>
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE_URL}/health`)
  return handleResponse<HealthResponse>(res)
}

export async function analyzeCase(payload: ContextWarRequest): Promise<ContextWarResponse> {
  const res = await fetch(`${API_BASE_URL}/api/context-war`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return handleResponse<ContextWarResponse>(res)
}

export async function extractUploadedFile(file: File): Promise<ExtractedFileResponse> {
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch(`${API_BASE_URL}/api/extract-file`, {
    method: 'POST',
    body: formData,
  })
  return handleResponse<ExtractedFileResponse>(res)
}

export async function fetchCases(): Promise<CasesResponse> {
  const res = await fetch(`${API_BASE_URL}/api/cases`)
  return handleResponse<CasesResponse>(res)
}

export async function fetchCaseById(caseId: string): Promise<ContextWarResponse> {
  const res = await fetch(`${API_BASE_URL}/api/cases/${encodeURIComponent(caseId)}`)
  return handleResponse<ContextWarResponse>(res)
}

export async function deleteCaseById(caseId: string): Promise<{ deleted: boolean }> {
  const res = await fetch(`${API_BASE_URL}/api/cases/${encodeURIComponent(caseId)}`, {
    method: 'DELETE',
  })
  return handleResponse<{ deleted: boolean }>(res)
}

export async function fetchTestScenarios(): Promise<{ scenarios: TestScenario[] }> {
  const res = await fetch(`${API_BASE_URL}/api/test-scenarios`)
  return handleResponse<{ scenarios: TestScenario[] }>(res)
}

export async function runTestSuite(): Promise<TestSuiteResponse> {
  const res = await fetch(`${API_BASE_URL}/api/test-suite`, { method: 'POST' })
  return handleResponse<TestSuiteResponse>(res)
}

export async function scoreCase(payload: ScoreRequest): Promise<ScoreResponse> {
  const res = await fetch(`${API_BASE_URL}/api/score`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return handleResponse<ScoreResponse>(res)
}
