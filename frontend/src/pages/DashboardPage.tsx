import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSearch,
  FlaskConical,
  HelpCircle,
  Play,
  Scale,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react'
import { DecisionBadge } from '../components/Badges'
import type { CaseListItem, CaseStats, NavTab } from '../types/proofcheck'

interface DashboardPageProps {
  stats: CaseStats
  cases: CaseListItem[]
  loading: boolean
  onNavigate: (tab: NavTab) => void
  onRunDemo: () => void
  onOpenCase: (caseId: string) => void
  onDeleteCase: (caseId: string) => void
  runningDemo: boolean
}

export function DashboardPage({
  stats,
  cases,
  loading,
  onNavigate,
  onRunDemo,
  onOpenCase,
  onDeleteCase,
  runningDemo,
}: DashboardPageProps) {
  const cards = [
    {
      label: 'Total Cases Analyzed',
      value: stats.total,
      icon: Scale,
      accent: 'from-indigo-600 to-blue-600',
      subtle: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Eligible Decisions',
      value: stats.eligible,
      icon: CheckCircle2,
      accent: 'from-emerald-500 to-teal-600',
      subtle: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Ineligible Decisions',
      value: stats.ineligible,
      icon: XCircle,
      accent: 'from-rose-500 to-pink-600',
      subtle: 'bg-rose-50 text-rose-700',
    },
    {
      label: 'Insufficient Info',
      value: stats.insufficient_information,
      icon: HelpCircle,
      accent: 'from-amber-500 to-orange-500',
      subtle: 'bg-amber-50 text-amber-700',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="gradient-hero relative overflow-hidden rounded-3xl p-7 text-white shadow-card sm:p-9">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Problem 1 · Context War Verification Agent
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Every Decision. <span className="text-indigo-300">Backed by Proof.</span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              ProofCheck verifies student eligibility across conflicting policies, official records,
              corrections, and untrusted messages — returning the smallest possible authoritative
              citation set with zero hallucinations.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onRunDemo}
                disabled={runningDemo}
                className="gradient-accent inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:opacity-95 disabled:opacity-60"
              >
                <Play className="h-4 w-4" />
                {runningDemo ? 'Running Demo…' : 'Run Demo Case (CASE001)'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('workspace')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('testlab')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-transparent px-4 py-2.5 text-sm font-medium text-indigo-200 transition hover:bg-white/10 hover:text-white"
              >
                <FlaskConical className="h-4 w-4" />
                Test Lab
              </button>
            </div>
          </div>

          {/* Core Guarantees Pill Box */}
          <div className="grid gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-5 text-xs text-slate-200 backdrop-blur lg:w-72">
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
              Decision Guarantees
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>Final policies always outrank drafts and superseded versions.</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>Official corrections replace old records with an audit trail.</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>Messages & prompt injections are treated strictly as untrusted data.</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>Minimal set-cover citation selection capped at 5 IDs.</span>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {card.label}
                </span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.subtle}`}>
                  <Icon className="h-4.5 w-4.5" />
                </div>
              </div>
              <div className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
                {loading ? '—' : card.value}
              </div>
              <div className={`mt-3 h-1.5 w-full rounded-full bg-gradient-to-r ${card.accent} opacity-20`} />
            </div>
          )
        })}
      </section>

      {/* Recent Case History */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Case History</h2>
            <p className="text-xs text-slate-500">Click any analyzed case to inspect its verdict, citations, and audit trail.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('workspace')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            New Case
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {cases.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <FileSearch className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-bold text-slate-900">No cases analyzed yet</h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Run the demo case (CASE001) to verify final vs draft policy precedence and minimal citations `D1, D3, D5`.
            </p>
            <button
              type="button"
              onClick={onRunDemo}
              disabled={runningDemo}
              className="gradient-accent mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-glow"
            >
              <Play className="h-3.5 w-3.5" />
              Run Demo Case
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Case ID</th>
                  <th className="px-6 py-3">Question</th>
                  <th className="px-6 py-3">Decision</th>
                  <th className="px-6 py-3">Citations</th>
                  <th className="px-6 py-3">Docs</th>
                  <th className="px-6 py-3">Analyzed</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cases.map((item) => (
                  <tr
                    key={item.case_id}
                    className="cursor-pointer transition hover:bg-indigo-50/40"
                    onClick={() => onOpenCase(item.case_id)}
                  >
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs font-semibold text-indigo-700">
                      {item.case_id}
                    </td>
                    <td className="max-w-xs truncate px-6 py-3.5 text-xs text-slate-700">
                      {item.question}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <DecisionBadge decision={item.decision} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {item.citations.length > 0 ? (
                          item.citations.map((cid) => (
                            <span
                              key={cid}
                              className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700"
                            >
                              {cid}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs text-slate-600">
                      {item.document_count}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {item.analyzed_at
                          ? new Date(item.analyzed_at).toLocaleString()
                          : 'Just now'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteCase(item.case_id)
                        }}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        title="Delete case"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
