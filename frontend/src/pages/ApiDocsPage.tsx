import { useState } from 'react'
import { ClipboardCopy, ExternalLink, Loader2, Play } from 'lucide-react'
import { API_BASE_URL, analyzeCase } from '../services/api'

const EXAMPLE_REQUEST = {
  case_id: 'CASE001',
  question: 'Is Asha eligible for Nexa?',
  documents: [
    {
      id: 'D1',
      type: 'final_policy',
      text: 'Nexa requires a CGPA of at least 7.0 and zero active backlogs.',
    },
    {
      id: 'D2',
      type: 'draft_policy',
      text: 'Draft policy requires CGPA 7.5.',
    },
    {
      id: 'D3',
      type: 'student_record',
      text: 'Asha has a CGPA of 7.2.',
    },
    {
      id: 'D5',
      type: 'student_record',
      text: 'Asha has zero active backlogs.',
    },
  ],
}

const EXAMPLE_RESPONSE = {
  case_id: 'CASE001',
  decision: 'eligible',
  citations: ['D1', 'D3', 'D5'],
  explanation:
    'The student satisfies all official eligibility requirements: CGPA 7.2 meets the required minimum of 7, and the official record confirms zero active backlogs.',
  missing_evidence: [],
  conflicts: [],
  ignored_documents: ['D2'],
  confidence: 'high',
}

const ENDPOINTS = [
  { method: 'POST', path: '/api/context-war', desc: 'Main Context War eligibility analysis & minimal citation selection.' },
  { method: 'POST', path: '/api/context-war/upload', desc: 'Multipart upload combining JSON documents and TXT/PDF/DOCX files.' },
  { method: 'POST', path: '/api/extract-file', desc: 'Safely validate and extract text from a single TXT, PDF, or DOCX file.' },
  { method: 'GET', path: '/health', desc: 'Health check, backend version, AI mode, and stored case count.' },
  { method: 'GET', path: '/api/cases', desc: 'List all analyzed cases with aggregate dashboard counts.' },
  { method: 'GET', path: '/api/cases/{case_id}', desc: 'Retrieve full stored verdict, evidence cards, and audit trail for a case.' },
  { method: 'POST', path: '/api/test-suite', desc: 'Run the built-in 7-scenario verification suite through the engine.' },
  { method: 'POST', path: '/api/score', desc: 'Score a submission using the 100-point hackathon rubric.' },
]

export function ApiDocsPage() {
  const [liveOutput, setLiveOutput] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleTryLive = async () => {
    setLoading(true)
    try {
      const res = await analyzeCase(EXAMPLE_REQUEST)
      const trimmed = {
        case_id: res.case_id,
        decision: res.decision,
        citations: res.citations,
        explanation: res.explanation,
        missing_evidence: res.missing_evidence,
        conflicts: res.conflicts,
        ignored_documents: res.ignored_documents,
        confidence: res.confidence,
      }
      setLiveOutput(JSON.stringify(trimmed, null, 2))
    } catch (err) {
      setLiveOutput(JSON.stringify({ error: (err as Error).message }, null, 2))
    } finally {
      setLoading(false)
    }
  }

  const handleCopyReq = async () => {
    await navigator.clipboard.writeText(JSON.stringify(EXAMPLE_REQUEST, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const methodColor = (method: string) =>
    method === 'POST'
      ? 'bg-indigo-100 text-indigo-700'
      : 'bg-emerald-100 text-emerald-700'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">API Documentation</h1>
          <p className="mt-1 text-sm text-slate-500">
            Connected to <span className="font-mono font-semibold text-indigo-700">{API_BASE_URL}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleTryLive}
            disabled={loading}
            className="gradient-accent inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-glow disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Try Demo Request Live
          </button>
          <a
            href={`${API_BASE_URL}/docs`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            Open Swagger UI
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Endpoints list */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-sm font-bold text-slate-900">Available Endpoints</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {ENDPOINTS.map((ep) => (
            <div key={`${ep.method}-${ep.path}`} className="flex flex-col gap-1 px-6 py-3.5 sm:flex-row sm:items-center sm:gap-4">
              <span className={`w-14 shrink-0 rounded-md px-2 py-0.5 text-center font-mono text-[11px] font-bold ${methodColor(ep.method)}`}>
                {ep.method}
              </span>
              <code className="shrink-0 font-mono text-xs font-semibold text-slate-900">{ep.path}</code>
              <span className="text-xs text-slate-500">{ep.desc}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Request & Response JSON */}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-navy-900 text-slate-100 shadow-card">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
            <span className="font-mono text-xs font-semibold text-indigo-300">
              POST /api/context-war — Request
            </span>
            <button
              type="button"
              onClick={handleCopyReq}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
            >
              <ClipboardCopy className="h-3 w-3" />
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-slate-200">
            {JSON.stringify(EXAMPLE_REQUEST, null, 2)}
          </pre>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-navy-900 text-slate-100 shadow-card">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
            <span className="font-mono text-xs font-semibold text-emerald-300">
              {liveOutput ? 'Live Response (from FastAPI)' : 'Expected Response'}
            </span>
            {liveOutput && (
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                200 OK
              </span>
            )}
          </div>
          <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-emerald-200">
            {liveOutput || JSON.stringify(EXAMPLE_RESPONSE, null, 2)}
          </pre>
        </section>
      </div>
    </div>
  )
}
