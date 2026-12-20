import { useState } from 'react'
import { ArrowRight, CheckCircle2, FileSearch, ShieldAlert } from 'lucide-react'
import { AuthorityBadge, StatusBadge } from '../components/Badges'
import type { ContextWarResponse, NavTab } from '../types/proofcheck'

interface InspectorPageProps {
  result: ContextWarResponse | null
  onNavigate: (tab: NavTab) => void
}

type FilterMode = 'all' | 'cited' | 'ignored' | 'superseded' | 'untrusted'

export function InspectorPage({ result, onNavigate }: InspectorPageProps) {
  const [filter, setFilter] = useState<FilterMode>('all')

  if (!result) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white px-6 py-20 text-center shadow-card">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <FileSearch className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900">Nothing to inspect yet</h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          Analyze a case first to see every document&apos;s authority classification, extracted facts, and selection reasoning.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="gradient-accent mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
        >
          Open Workspace
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    )
  }

  const docs = result.document_analyses
  const filtered = docs.filter((d) => {
    if (filter === 'cited') return d.status === 'cited'
    if (filter === 'ignored') return d.status !== 'cited'
    if (filter === 'superseded') return d.status === 'superseded' || d.status === 'corrected' || d.status === 'ignored_draft'
    if (filter === 'untrusted') return d.authority_tier === 'untrusted' || d.prompt_injection_detected
    return true
  })

  const filters: Array<{ id: FilterMode; label: string; count: number }> = [
    { id: 'all', label: 'All Documents', count: docs.length },
    { id: 'cited', label: 'Selected Proof', count: docs.filter((d) => d.status === 'cited').length },
    { id: 'ignored', label: 'Not Selected', count: docs.filter((d) => d.status !== 'cited').length },
    {
      id: 'superseded',
      label: 'Draft / Replaced',
      count: docs.filter((d) => ['superseded', 'corrected', 'ignored_draft'].includes(d.status)).length,
    },
    {
      id: 'untrusted',
      label: 'Untrusted / Injection',
      count: docs.filter((d) => d.authority_tier === 'untrusted' || d.prompt_injection_detected).length,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Evidence Inspector</h1>
          <p className="mt-1 text-sm text-slate-500">
            Complete authority audit for case <span className="font-mono font-bold text-indigo-700">{result.case_id}</span> — showing why every document was selected or ignored.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('results')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          Back to Verdict
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === f.id
                ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
            }`}
          >
            <span>{f.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                filter === f.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {f.count}
            </span>
          </button>
        ))}
      </div>

      {/* Document Inspector Cards */}
      <div className="grid gap-4">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
            No documents match the selected filter.
          </div>
        ) : (
          filtered.map((doc) => {
            const isCited = doc.status === 'cited'
            return (
              <div
                key={doc.id}
                className={`rounded-2xl border bg-white p-5 shadow-card transition ${
                  isCited
                    ? 'border-emerald-300 ring-1 ring-emerald-200/70'
                    : doc.prompt_injection_detected
                      ? 'border-rose-300'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                        isCited ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'
                      }`}
                    >
                      {isCited && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {doc.id}
                    </span>
                    <AuthorityBadge tier={doc.authority_tier} />
                    <StatusBadge status={doc.status} />
                    {doc.prompt_injection_detected && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        <ShieldAlert className="h-3 w-3" />
                        Injection Blocked
                      </span>
                    )}
                    {doc.title && <span className="text-sm font-bold text-slate-900">{doc.title}</span>}
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    type: {doc.type} · {doc.extraction_method}
                  </span>
                </div>

                <div className="mt-3 rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                  {doc.text_preview || <span className="italic text-slate-400">(No text content — structured facts only)</span>}
                </div>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="text-xs text-slate-600">
                    <strong className={isCited ? 'text-emerald-700' : 'text-slate-800'}>
                      {isCited ? 'Why selected: ' : 'Why ignored / unused: '}
                    </strong>
                    {doc.reason}
                  </div>

                  {(doc.corrects || doc.supersedes) && (
                    <div className="shrink-0 space-x-1.5">
                      {doc.corrects && (
                        <span className="rounded-md bg-violet-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-violet-700">
                          corrects → {doc.corrects}
                        </span>
                      )}
                      {doc.supersedes && (
                        <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
                          supersedes → {doc.supersedes}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {Object.keys(doc.extracted_facts).length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Extracted facts:
                    </span>
                    {Object.entries(doc.extracted_facts).map(([k, v]) => (
                      <span
                        key={k}
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
                      >
                        {k}: <strong>{String(v)}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
