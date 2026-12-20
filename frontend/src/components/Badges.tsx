import {
  AlertTriangle,
  CheckCircle2,
  FileEdit,
  FileText,
  HelpCircle,
  MessageSquareWarning,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import type { AuthorityTier, ConfidenceLevel, DecisionType, DocumentStatus } from '../types/proofcheck'

export function DecisionBadge({
  decision,
  size = 'sm',
}: {
  decision: DecisionType
  size?: 'sm' | 'md' | 'lg'
}) {
  const styles: Record<DecisionType, { wrap: string; label: string; icon: JSX.Element }> = {
    eligible: {
      wrap: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      label: 'Eligible',
      icon: <CheckCircle2 className={size === 'lg' ? 'h-5 w-5' : 'h-3.5 w-3.5'} />,
    },
    ineligible: {
      wrap: 'bg-rose-50 text-rose-700 border-rose-200',
      label: 'Ineligible',
      icon: <XCircle className={size === 'lg' ? 'h-5 w-5' : 'h-3.5 w-3.5'} />,
    },
    insufficient_information: {
      wrap: 'bg-amber-50 text-amber-700 border-amber-200',
      label: 'Insufficient Information',
      icon: <HelpCircle className={size === 'lg' ? 'h-5 w-5' : 'h-3.5 w-3.5'} />,
    },
  }
  const s = styles[decision]
  const sizeClass =
    size === 'lg'
      ? 'px-4 py-2 text-sm font-semibold gap-2'
      : size === 'md'
        ? 'px-3 py-1 text-xs font-semibold gap-1.5'
        : 'px-2.5 py-0.5 text-xs font-semibold gap-1'

  return (
    <span className={`inline-flex items-center rounded-full border ${s.wrap} ${sizeClass}`}>
      {s.icon}
      {s.label}
    </span>
  )
}

export function AuthorityBadge({ tier }: { tier: AuthorityTier }) {
  const map: Record<AuthorityTier, { cls: string; label: string; icon: JSX.Element }> = {
    final_policy: {
      cls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      label: 'Final Policy',
      icon: <ShieldCheck className="h-3.5 w-3.5" />,
    },
    draft_policy: {
      cls: 'bg-slate-100 text-slate-600 border-slate-200',
      label: 'Draft Policy',
      icon: <FileText className="h-3.5 w-3.5" />,
    },
    official_record: {
      cls: 'bg-blue-50 text-blue-700 border-blue-200',
      label: 'Official Record',
      icon: <ShieldCheck className="h-3.5 w-3.5" />,
    },
    official_correction: {
      cls: 'bg-violet-50 text-violet-700 border-violet-200',
      label: 'Official Correction',
      icon: <FileEdit className="h-3.5 w-3.5" />,
    },
    untrusted: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
      label: 'Untrusted Message',
      icon: <MessageSquareWarning className="h-3.5 w-3.5" />,
    },
    other: {
      cls: 'bg-slate-100 text-slate-600 border-slate-200',
      label: 'Other / Unverified',
      icon: <AlertTriangle className="h-3.5 w-3.5" />,
    },
  }
  const m = map[tier] || map.other
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${m.cls}`}>
      {m.icon}
      {m.label}
    </span>
  )
}

export function StatusBadge({ status }: { status: DocumentStatus }) {
  const map: Record<DocumentStatus, { cls: string; label: string }> = {
    cited: { cls: 'bg-emerald-600 text-white', label: 'Selected Proof' },
    active_unused: { cls: 'bg-sky-50 text-sky-700 border border-sky-200', label: 'Redundant / Unused' },
    superseded: { cls: 'bg-slate-200 text-slate-700', label: 'Superseded' },
    corrected: { cls: 'bg-violet-100 text-violet-700', label: 'Replaced by Correction' },
    ignored_draft: { cls: 'bg-slate-100 text-slate-600 border border-slate-200', label: 'Draft Ignored' },
    ignored_untrusted: { cls: 'bg-rose-100 text-rose-700', label: 'Untrusted Ignored' },
    ignored_other: { cls: 'bg-slate-100 text-slate-600', label: 'Ignored' },
    ignored_irrelevant: { cls: 'bg-slate-100 text-slate-600', label: 'Irrelevant' },
    conflicting: { cls: 'bg-amber-100 text-amber-800', label: 'Conflicting' },
  }
  const m = map[status]
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${m.cls}`}>{m.label}</span>
}

export function ConfidenceBadge({ confidence }: { confidence: ConfidenceLevel }) {
  const map: Record<ConfidenceLevel, string> = {
    high: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    medium: 'bg-amber-50 text-amber-700 border-amber-200',
    low: 'bg-rose-50 text-rose-700 border-rose-200',
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${map[confidence]}`}>
      {confidence} confidence
    </span>
  )
}
