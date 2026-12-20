import { useCallback, useEffect, useState } from 'react'
import { Menu, RefreshCw, ShieldCheck } from 'lucide-react'
import { Sidebar } from './components/Sidebar'
import { ApiDocsPage } from './pages/ApiDocsPage'
import { DashboardPage } from './pages/DashboardPage'
import { InspectorPage } from './pages/InspectorPage'
import { ResultsPage } from './pages/ResultsPage'
import { TestLabPage } from './pages/TestLabPage'
import { WorkspacePage } from './pages/WorkspacePage'
import {
  analyzeCase,
  deleteCaseById,
  fetchCaseById,
  fetchCases,
  fetchHealth,
  fetchTestScenarios,
} from './services/api'
import type {
  CaseListItem,
  CaseStats,
  ContextWarResponse,
  DocumentInput,
  HealthResponse,
  NavTab,
  TestScenario,
} from './types/proofcheck'

const DEMO_CASE_ID = 'CASE001'
const DEMO_QUESTION = 'Is Asha eligible for Nexa?'
const DEMO_DOCS: DocumentInput[] = [
  {
    id: 'D1',
    type: 'final_policy',
    title: 'Nexa Final Eligibility Policy',
    text: 'Final policy: Nexa requires a CGPA of at least 7.0 and zero active backlogs.',
  },
  {
    id: 'D2',
    type: 'draft_policy',
    title: 'Nexa Draft Policy',
    text: 'Draft policy requires CGPA 7.5.',
  },
  {
    id: 'D3',
    type: 'student_record',
    title: 'Official Transcript (CGPA)',
    text: 'Official student record: Asha has a CGPA of 7.2.',
  },
  {
    id: 'D5',
    type: 'student_record',
    title: 'Official Backlog Clearance',
    text: 'Official student record: Asha has zero active backlogs.',
  },
]

const EMPTY_STATS: CaseStats = {
  total: 0,
  eligible: 0,
  ineligible: 0,
  insufficient_information: 0,
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)

  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [apiOnline, setApiOnline] = useState(false)
  const [stats, setStats] = useState<CaseStats>(EMPTY_STATS)
  const [cases, setCases] = useState<CaseListItem[]>([])
  const [scenarios, setScenarios] = useState<TestScenario[]>([])
  const [loadingDashboard, setLoadingDashboard] = useState(true)

  const [caseId, setCaseId] = useState(DEMO_CASE_ID)
  const [question, setQuestion] = useState(DEMO_QUESTION)
  const [documents, setDocuments] = useState<DocumentInput[]>(DEMO_DOCS)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [currentResult, setCurrentResult] = useState<ContextWarResponse | null>(null)

  const refreshBackendData = useCallback(async () => {
    setLoadingDashboard(true)
    try {
      const [h, c, s] = await Promise.all([
        fetchHealth(),
        fetchCases(),
        fetchTestScenarios(),
      ])
      setHealth(h)
      setApiOnline(true)
      setStats(c.stats)
      setCases(c.cases)
      setScenarios(s.scenarios)
    } catch {
      setApiOnline(false)
    } finally {
      setLoadingDashboard(false)
    }
  }, [])

  useEffect(() => {
    refreshBackendData()
  }, [refreshBackendData])

  const handleAnalyze = async (
    overrideId?: string,
    overrideQuestion?: string,
    overrideDocs?: DocumentInput[],
  ) => {
    setAnalyzing(true)
    setAnalysisError(null)
    try {
      const payload = {
        case_id: overrideId ?? caseId,
        question: overrideQuestion ?? question,
        documents: overrideDocs ?? documents,
      }
      const res = await analyzeCase(payload)
      setCurrentResult(res)
      setActiveTab('results')
      await refreshBackendData()
    } catch (err) {
      setAnalysisError((err as Error).message)
    } finally {
      setAnalyzing(false)
    }
  }

  const handleRunDemo = async () => {
    setCaseId(DEMO_CASE_ID)
    setQuestion(DEMO_QUESTION)
    setDocuments(DEMO_DOCS)
    await handleAnalyze(DEMO_CASE_ID, DEMO_QUESTION, DEMO_DOCS)
  }

  const handleLoadScenario = (scenario: TestScenario) => {
    setCaseId(scenario.case_id)
    setQuestion(scenario.question)
    setDocuments(scenario.documents)
    setAnalysisError(null)
    setActiveTab('workspace')
  }

  const handleResetDemo = () => {
    setCaseId(DEMO_CASE_ID)
    setQuestion(DEMO_QUESTION)
    setDocuments(DEMO_DOCS)
    setAnalysisError(null)
  }

  const handleOpenCase = async (id: string) => {
    try {
      const res = await fetchCaseById(id)
      setCurrentResult(res)
      setActiveTab('results')
    } catch (err) {
      setAnalysisError((err as Error).message)
    }
  }

  const handleDeleteCase = async (id: string) => {
    try {
      await deleteCaseById(id)
      await refreshBackendData()
      if (currentResult?.case_id === id) {
        setCurrentResult(null)
      }
    } catch {
      // ignore
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar
        activeTab={activeTab}
        onSelect={setActiveTab}
        health={health}
        apiOnline={apiOnline}
        hasResult={Boolean(currentResult)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/85 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <div className="gradient-accent flex h-7 w-7 items-center justify-center rounded-lg">
                <ShieldCheck className="h-4 w-4 text-white" />
              </div>
              <span className="text-sm font-bold text-slate-900">ProofCheck</span>
            </div>
            <div className="hidden text-xs font-medium text-slate-500 lg:block">
              <span className="font-semibold text-slate-800">Every Decision.</span> Backed by Proof.
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!apiOnline && (
              <span className="hidden rounded-full bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700 sm:inline-flex">
                Backend unreachable — check server on port 8000
              </span>
            )}
            <button
              type="button"
              onClick={refreshBackendData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingDashboard ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeTab === 'dashboard' && (
            <DashboardPage
              stats={stats}
              cases={cases}
              loading={loadingDashboard}
              onNavigate={setActiveTab}
              onRunDemo={handleRunDemo}
              onOpenCase={handleOpenCase}
              onDeleteCase={handleDeleteCase}
              runningDemo={analyzing}
            />
          )}

          {activeTab === 'workspace' && (
            <WorkspacePage
              caseId={caseId}
              question={question}
              documents={documents}
              scenarios={scenarios}
              analyzing={analyzing}
              error={analysisError}
              onChangeCaseId={setCaseId}
              onChangeQuestion={setQuestion}
              onChangeDocuments={setDocuments}
              onLoadScenario={handleLoadScenario}
              onResetDemo={handleResetDemo}
              onAnalyze={() => handleAnalyze()}
            />
          )}

          {activeTab === 'results' && (
            <ResultsPage result={currentResult} onNavigate={setActiveTab} />
          )}

          {activeTab === 'inspector' && (
            <InspectorPage result={currentResult} onNavigate={setActiveTab} />
          )}

          {activeTab === 'testlab' && (
            <TestLabPage scenarios={scenarios} onLoadScenario={handleLoadScenario} />
          )}

          {activeTab === 'apidocs' && <ApiDocsPage />}
        </main>
      </div>
    </div>
  )
}
