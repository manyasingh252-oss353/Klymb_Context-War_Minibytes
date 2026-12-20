import { useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCopy,
  FileSearch,
  HelpCircle,
  History,
  Info,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { AuthorityBadge, ConfidenceBadge } from '../components/Badges'
import { scoreCase } from '../services/api'
import type { ContextWarResponse, DecisionType, NavTab, ScoreResponse } from '../types/proofcheck'

interface ResultsPageProps {
  result: ContextWarResponse | null
  onNavigate: (tab: NavTab) => void
}

export function ResultsPage({ result, onNavigate }: ResultsPageProps) {
  const [copied, setCopied] = useState(false)
  const [expectedDecision, setExpectedDecision] = useState<DecisionType>('eligible')
  const [expectedCitationsInput, setExpectedCitationsInput] = useState('D1, D3, D5')
  const [scoreResult, setScoreResult] = useState<ScoreResponse | null>(null)
  const [scoreError, setScoreError] = useState<string | null>(null)
  const [scoring, setScoring] = useState(false)

  if (!result) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white px-6 py-20 text-center shadow-card">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <FileSearch className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900">No analysis results yet</h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          Run a case from the Context War Workspace or Dashboard to inspect the verdict, minimal citations, warnings, and official rubric score.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="gradient-accent mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
        >
          Go to Context War
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    )
  }

  const decisionTheme = {
    eligible: {
      bg: 'from-emerald-600 to-teal-700',
      icon: CheckCircle2,
      label: 'ELIGIBLE',
      sub: 'All required eligibility conditions are proven by authoritative evidence.',
    },
    ineligible: {
      bg: 'from-rose-600 to-red-700',
      icon: XCircle,
      label: 'INELIGIBLE',
      sub: 'A proven disqualifying condition violates official policy.',
    },
    insufficient_information: {
      bg: 'from-amber-500 to-orange-600',
      icon: HelpCircle,
      label: 'INSUFFICIENT INFORMATION',
      sub: 'Missing evidence or unresolved equal-authority conflicts prevent a final verdict.',
    },
  }[result.decision]

  const DecisionIcon = decisionTheme.icon
  const citedDocs = result.document_analyses.filter((d) => result.citations.includes(d.id))
  const injectionDocs = result.document_analyses.filter((d) => d.prompt_injection_detected)

  const handleCopyJson = async () => {
    const clean = {
      case_id: result.case_id,
      decision: result.decision,
      citations: result.citations,
      explanation: result.explanation,
      missing_evidence: result.missing_evidence,
      conflicts: result.conflicts,
      ignored_documents: result.ignored_documents,
      confidence: result.confidence,
    }
    await navigator.clipboard.writeText(JSON.stringify(clean, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const handleScore = async () => {
    setScoring(true)
    setScoreError(null)
    try {
      // Allow multiple accepted minimal sets separated by semicolons: "D1, D3, D5; D1, D4"
      const sets = expectedCitationsInput
        .split(';')
        .map((group) =>
          group
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean),
        )
        .filter((arr) => arr.length > 0)

      const res = await scoreCase({
        case_id: result.case_id,
        submitted_decision: result.decision,
        submitted_citations: result.citations,
        expected_decision: expectedDecision,
        expected_citation_sets: sets,
      })
      setScoreResult(res)
    } catch (err) {
      setScoreError((err as Error).message)
    } finally {
      setScoring(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Large Decision Indicator Banner */}
      <section className={`rounded-3xl bg-gradient-to-br ${decisionTheme.bg} p-7 text-white shadow-card`}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
              <DecisionIcon className="h-8 w-8 text-white" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/80">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono">{result.case_id}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5">
                  <Sparkles className="h-3 w-3" />
                  {result.ai_mode === 'hybrid_llm' ? 'Hybrid LLM' : 'Deterministic Fallback'}
                </span>
              </div>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{decisionTheme.label}</h1>
              <p className="mt-1 max-w-2xl text-sm text-white/90">{result.explanation}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold capitalize text-slate-900">
              {result.confidence} confidence
            </span>
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
              {copied ? 'Copied JSON!' : 'Copy JSON'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inspector')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-900 transition hover:bg-slate-100"
            >
              Inspect All Docs
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Minimal Citation Pills */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-white/15 pt-5">
          <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
            Minimal Proof Citations ({result.citations.length}/5):
          </span>
          {result.citations.length > 0 ? (
            result.citations.map((cid) => (
              <span
                key={cid}
                className="rounded-lg bg-white px-3 py-1 font-mono text-sm font-extrabold text-slate-900 shadow-sm"
              >
                {cid}
              </span>
            ))
          ) : (
            <span className="text-xs text-white/80">None available</span>
          )}
          {result.ignored_documents.length > 0 && (
            <span className="ml-auto text-xs text-white/80">
              Ignored: <span className="font-mono font-semibold">{result.ignored_documents.join(', ')}</span>
            </span>
          )}
        </div>
      </section>

      {/* Warnings: Missing Evidence, Conflicts, Prompt Injection */}
      {(result.missing_evidence.length > 0 || result.conflicts.length > 0 || injectionDocs.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {result.missing_evidence.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <AlertTriangle className="h-4.5 w-4.5 text-amber-600" />
                Missing Authoritative Evidence
              </div>
              <ul className="mt-2 space-y-1 text-xs text-amber-800">
                {result.missing_evidence.map((m) => (
                  <li key={m} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    {m}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.conflicts.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
                <ShieldAlert className="h-4.5 w-4.5 text-rose-600" />
                Equal-Authority Conflicts Detected
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-rose-800">
                {result.conflicts.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          {injectionDocs.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 md:col-span-2">
              <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
                <ShieldAlert className="h-4.5 w-4.5 text-rose-600" />
                Untrusted Prompt-Injection Attempt Blocked
              </div>
              <p className="mt-1 text-xs text-rose-800">
                Document(s){' '}
                <span className="font-mono font-bold">{injectionDocs.map((d) => d.id).join(', ')}</span>{' '}
                contained instruction-like override attempts. ProofCheck treats all document text strictly as untrusted data.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Selected Evidence Cards + Condition Evaluation Matrix */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Selected Evidence Cards */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Selected Evidence Cards</h2>
            <ConfidenceBadge confidence={result.confidence} />
          </div>
          <div className="mt-4 space-y-3">
            {citedDocs.length === 0 ? (
              <p className="text-xs text-slate-500">No authoritative documents were selected as proof.</p>
            ) : (
              citedDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-emerald-600 px-2 py-0.5 font-mono text-xs font-bold text-white">
                        {doc.id}
                      </span>
                      <AuthorityBadge tier={doc.authority_tier} />
                      {doc.title && (
                        <span className="text-xs font-semibold text-slate-700">{doc.title}</span>
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-emerald-700">
                      {doc.extraction_method}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">{doc.text_preview}</p>
                  {Object.keys(doc.extracted_facts).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {Object.entries(doc.extracted_facts).map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700 shadow-sm"
                        >
                          {k}: <strong>{String(v)}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Condition Evaluation + Audit Trail */}
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <h2 className="text-sm font-bold text-slate-900">Eligibility Condition Breakdown</h2>
            <div className="mt-3 space-y-2.5">
              {result.conditions.map((cond) => {
                const badgeCls =
                  cond.status === 'passed'
                    ? 'bg-emerald-100 text-emerald-800'
                    : cond.status === 'failed'
                      ? 'bg-rose-100 text-rose-800'
                      : cond.status === 'conflict'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                return (
                  <div key={cond.condition} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{cond.condition}</span>
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${badgeCls}`}>
                        {cond.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-4 text-xs text-slate-600">
                      <span>Required: <strong className="text-slate-900">{cond.required || '—'}</strong></span>
                      <span>Actual: <strong className="text-slate-900">{cond.actual || '—'}</strong></span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">{cond.detail}</p>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">Authority & Audit Trail</h2>
            </div>
            {result.audit_trail.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No overrides, corrections, or blocked messages were triggered for this case.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {result.audit_trail.map((entry, idx) => (
                  <li
                    key={`${entry.action}-${idx}`}
                    className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-700"
                  >
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    <div>
                      <div className="font-mono text-[11px] font-semibold text-indigo-700">
                        {entry.action}
                      </div>
                      <div>{entry.reason}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Hackathon Rubric Scoring Calculator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">Official Rubric Score Calculator</h2>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-[11px] font-semibold text-indigo-700">
            Decision 40 pts + Evidence 60 pts = 100 pts
          </span>
        </div>
        <div className="mt-2 flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-800">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <span>
            True official evaluation requires the <strong>judge&apos;s expected evidence set</strong>.
            ProofCheck never invents official ground truth — enter the judge&apos;s expected decision and accepted minimal ID set(s) below.
          </span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Judge Expected Decision
            </label>
            <select
              value={expectedDecision}
              onChange={(e) => setExpectedDecision(e.target.value as DecisionType)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-indigo-500"
            >
              <option value="eligible">eligible</option>
              <option value="ineligible">ineligible</option>
              <option value="insufficient_information">insufficient_information</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Accepted Minimal Citation Set(s) (separate multiple sets with `;`)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={expectedCitationsInput}
                onChange={(e) => setExpectedCitationsInput(e.target.value)}
                placeholder="D1, D3, D5"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleScore}
                disabled={scoring}
                className="gradient-accent rounded-xl px-4 py-2 text-xs font-bold text-white shadow-glow disabled:opacity-50"
              >
                {scoring ? 'Scoring…' : 'Calculate'}
              </button>
            </div>
          </div>
        </div>

        {scoreError && <p className="mt-3 text-xs font-medium text-rose-600">{scoreError}</p>}

        {scoreResult && (
          <div className="mt-4 grid gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4 sm:grid-cols-4">
            <div>
              <div className="text-[11px] font-semibold uppercase text-slate-500">Decision Score</div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">
                {scoreResult.decision_score} <span className="text-xs font-medium text-slate-500">/ 40</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase text-slate-500">Evidence Score</div>
              <div className="mt-1 text-2xl font-extrabold text-indigo-700">
                {scoreResult.evidence_score} <span className="text-xs font-medium text-slate-500">/ 60</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase text-slate-500">Total Score</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-700">
                {scoreResult.total_score} <span className="text-xs font-medium text-slate-500">/ 100</span>
              </div>
            </div>
            <div className="text-xs text-slate-600">
              <div className="font-semibold text-slate-800">Formula Breakdown</div>
              <div className="mt-1 font-mono text-[11px]">{scoreResult.formula_breakdown}</div>
              <div className="mt-1 text-[11px]">
                Matching: <strong className="font-mono">{scoreResult.matching_ids.join(', ') || 'None'}</strong>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
