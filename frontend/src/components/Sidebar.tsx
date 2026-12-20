import {
  Activity,
  Code2,
  FileSearch,
  FlaskConical,
  LayoutDashboard,
  Scale,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import type { HealthResponse, NavTab } from '../types/proofcheck'

interface SidebarProps {
  activeTab: NavTab
  onSelect: (tab: NavTab) => void
  health: HealthResponse | null
  apiOnline: boolean
  hasResult: boolean
  mobileOpen: boolean
  onCloseMobile: () => void
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; desc: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', desc: 'Overview & history', icon: LayoutDashboard },
  { id: 'workspace', label: 'Context War', desc: 'Build & run a case', icon: Scale },
  { id: 'results', label: 'Results & Score', desc: 'Decision & rubric', icon: Activity },
  { id: 'inspector', label: 'Evidence Inspector', desc: 'Audit every doc', icon: FileSearch },
  { id: 'testlab', label: 'Test Laboratory', desc: 'Run 7 test cases', icon: FlaskConical },
  { id: 'apidocs', label: 'API Docs', desc: 'Endpoints & JSON', icon: Code2 },
]

export function Sidebar({
  activeTab,
  onSelect,
  health,
  apiOnline,
  hasResult,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-100">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="gradient-accent flex h-10 w-10 items-center justify-center rounded-xl shadow-glow">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-white">ProofCheck</div>
            <div className="text-[11px] font-medium text-indigo-300">Context War AI Agent</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          Workspace
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id)
                onCloseMobile()
              }}
              className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-all ${
                isActive
                  ? 'gradient-accent text-white shadow-glow'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-indigo-300'}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="truncate">{item.label}</span>
                  {(item.id === 'results' || item.id === 'inspector') && hasResult && !isActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  )}
                </div>
                <div className={`truncate text-[11px] ${isActive ? 'text-indigo-100' : 'text-slate-400'}`}>
                  {item.desc}
                </div>
              </div>
            </button>
          )
        })}
      </nav>

      {/* Engine status footer */}
      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl border border-white/10 bg-navy-800/80 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Backend API
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                apiOnline
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${apiOnline ? 'bg-emerald-400' : 'bg-rose-400'}`} />
              {apiOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>
              {health?.ai_mode === 'hybrid_llm'
                ? 'Hybrid LLM + Rules'
                : 'Deterministic Fallback'}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {apiOnline
              ? `${health?.cases_stored ?? 0} case(s) stored · v${health?.version ?? '2.0'}`
              : 'Start FastAPI on port 8000'}
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-72 shrink-0 lg:block">{navContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onCloseMobile} />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-2xl">{navContent}</aside>
        </div>
      )}
    </>
  )
}
