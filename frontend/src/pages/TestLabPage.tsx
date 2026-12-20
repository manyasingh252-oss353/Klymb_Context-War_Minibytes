import { useState } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  XCircle,
} from 'lucide-react'
import { DecisionBadge } from '../components/Badges'
import { runTestSuite } from '../services/api'
import type { TestScenario, TestSuiteResponse } from '../types/proofcheck'

interface TestLabPageProps {
  scenarios: TestScenario[]
  onLoadScenario: (scenario: TestScenario) => void
}

export function TestLabPage({ scenarios, onLoadScenario }: TestLabPageProps) {
  const [suite, setSuite] = useState<TestSuiteResponse | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleRunSuite = async () => {
    setRunning(true)
    setError(null)
    try {
      const data = await runTestSuite()
      setSuite(data)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setRunning(false)
    }
  }

  const getResultForId = (id: string) => suite?.results.find((r) => r.id === id)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Test Laboratory</h1>
          <p className="mt-1 text-sm text-slate-500">
            Execute the full Context War verification suite against the live backend and compare expected vs actual verdicts and citations.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunSuite}
          disabled={running}
          className="gradient-accent inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:opacity-95 disabled:opacity-60"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {running ? 'Running All Tests…' : 'Run All 7 Tests'}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Banner */}
      {suite && (
        <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:grid-cols-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Total Tests
            </div>
            <div className="mt-1 text-3xl font-extrabold text-slate-900">{suite.total_tests}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Passed
            </div>
            <div className="mt-1 text-3xl font-extrabold text-emerald-600">{suite.passed_tests}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Failed
            </div>
            <div className={`mt-1 text-3xl font-extrabold ${suite.failed_tests > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
              {suite.failed_tests}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Avg Rubric Score
            </div>
            <div className="mt-1 text-3xl font-extrabold text-indigo-700">
              {suite.average_score} <span className="text-xs font-medium text-slate-400">/ 100</span>
            </div>
          </div>
        </section>
      )}

      {/* Scenario Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {scenarios.map((scenario) => {
          const res = getResultForId(scenario.id)
          return (
            <div
              key={scenario.id}
              className={`rounded-2xl border bg-white p-5 shadow-card transition ${
                res
                  ? res.passed
                    ? 'border-emerald-200'
                    : 'border-rose-300'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <FlaskConical className="h-4 w-4 text-indigo-600" />
                    <h2 className="text-sm font-bold text-slate-900">{scenario.name}</h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{scenario.description}</p>
                </div>
                {res && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      res.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {res.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                    {res.passed ? `${res.score.total_score}/100` : 'FAILED'}
                  </span>
                )}
              </div>

              <div className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Expected
                  </div>
                  <div className="mt-1.5">
                    <DecisionBadge decision={scenario.expected_decision} />
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-slate-600">
                    [{scenario.expected_citations.join(', ')}]
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Actual
                  </div>
                  {res ? (
                    <>
                      <div className="mt-1.5">
                        <DecisionBadge decision={res.actual_decision} />
                      </div>
                      <div className="mt-1.5 font-mono text-[11px] text-slate-700">
                        [{res.actual_citations.join(', ')}]
                      </div>
                    </>
                  ) : (
                    <div className="mt-2 text-[11px] italic text-slate-400">Not executed yet</div>
                  )}
                </div>
              </div>

              {res && (
                <p className="mt-2.5 text-[11px] text-slate-600">{res.explanation}</p>
              )}

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="font-mono text-[11px] text-slate-400">
                  {scenario.case_id} · {scenario.documents.length} docs
                </span>
                <button
                  type="button"
                  onClick={() => onLoadScenario(scenario)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
                >
                  Open in Workspace
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
