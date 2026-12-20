import { useState, type ChangeEvent, type FormEvent } from 'react'
import {
  AlertCircle,
  FilePlus2,
  FileUp,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { extractUploadedFile } from '../services/api'
import type { DocumentInput, TestScenario } from '../types/proofcheck'

interface WorkspacePageProps {
  caseId: string
  question: string
  documents: DocumentInput[]
  scenarios: TestScenario[]
  analyzing: boolean
  error: string | null
  onChangeCaseId: (val: string) => void
  onChangeQuestion: (val: string) => void
  onChangeDocuments: (docs: DocumentInput[]) => void
  onLoadScenario: (scenario: TestScenario) => void
  onResetDemo: () => void
  onAnalyze: () => void
}

const DOC_TYPE_OPTIONS = [
  { value: 'final_policy', label: 'Final Policy (Authoritative)' },
  { value: 'draft_policy', label: 'Draft Policy (Non-Authoritative)' },
  { value: 'student_record', label: 'Official Student Record' },
  { value: 'official_correction', label: 'Official Correction' },
  { value: 'message', label: 'Informal Message (Untrusted)' },
  { value: 'email', label: 'Email / Chat (Untrusted)' },
]

export function WorkspacePage({
  caseId,
  question,
  documents,
  scenarios,
  analyzing,
  error,
  onChangeCaseId,
  onChangeQuestion,
  onChangeDocuments,
  onLoadScenario,
  onResetDemo,
  onAnalyze,
}: WorkspacePageProps) {
  const [docId, setDocId] = useState('')
  const [docType, setDocType] = useState('student_record')
  const [docTitle, setDocTitle] = useState('')
  const [docText, setDocText] = useState('')
  const [docCorrects, setDocCorrects] = useState('')
  const [docSupersedes, setDocSupersedes] = useState('')
  const [docDataJson, setDocDataJson] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)

  const suggestNextId = () => {
    const existing = new Set(documents.map((d) => d.id.toUpperCase()))
    for (let i = 1; i <= 99; i++) {
      const candidate = `D${i}`
      if (!existing.has(candidate)) return candidate
    }
    return `D${documents.length + 1}`
  }

  const handleAddDocument = (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const id = (docId || suggestNextId()).trim()
    if (!id) {
      setFormError('Document ID is required.')
      return
    }
    if (documents.some((d) => d.id === id)) {
      setFormError(`Document ID "${id}" already exists. Document IDs must be unique.`)
      return
    }
    if (!docText.trim() && !docDataJson.trim()) {
      setFormError('Please enter document text or structured JSON data.')
      return
    }

    let parsedData: Record<string, unknown> | undefined
    if (docDataJson.trim()) {
      try {
        const parsed = JSON.parse(docDataJson)
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          throw new Error('Must be a JSON object.')
        }
        parsedData = parsed as Record<string, unknown>
      } catch (err) {
        setFormError(`Invalid structured JSON data: ${(err as Error).message}`)
        return
      }
    }

    const newDoc: DocumentInput = {
      id,
      type: docType,
      title: docTitle.trim() || undefined,
      text: docText.trim(),
      corrects: docCorrects.trim() || undefined,
      supersedes: docSupersedes.trim() || undefined,
      data: parsedData,
    }
    onChangeDocuments([...documents, newDoc])
    setDocId('')
    setDocTitle('')
    setDocText('')
    setDocCorrects('')
    setDocSupersedes('')
    setDocDataJson('')
  }

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setUploading(true)
    setFormError(null)
    setUploadStatus(null)
    try {
      const extracted = await extractUploadedFile(file)
      const nextId = suggestNextId()
      onChangeDocuments([
        ...documents,
        {
          id: nextId,
          type: docType,
          title: extracted.filename,
          filename: extracted.filename,
          text: extracted.text,
        },
      ])
      setUploadStatus(`Extracted ${extracted.filename} as ${nextId} (${extracted.size_bytes.toLocaleString()} bytes).`)
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const handleRemoveDoc = (id: string) => {
    onChangeDocuments(documents.filter((d) => d.id !== id))
  }

  const handleUpdateDocText = (id: string, text: string) => {
    onChangeDocuments(documents.map((d) => (d.id === id ? { ...d, text } : d)))
  }

  const typeBadgeColor = (type: string) => {
    if (type === 'final_policy') return 'bg-indigo-50 text-indigo-700 border-indigo-200'
    if (type === 'draft_policy') return 'bg-slate-100 text-slate-600 border-slate-200'
    if (type === 'official_correction') return 'bg-violet-50 text-violet-700 border-violet-200'
    if (type === 'message' || type === 'email') return 'bg-rose-50 text-rose-700 border-rose-200'
    return 'bg-blue-50 text-blue-700 border-blue-200'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Context War Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Assemble policies, official records, corrections, and messages — then run verifiable proof analysis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Load Demo Case
          </button>
          <button
            type="button"
            onClick={onAnalyze}
            disabled={analyzing || documents.length === 0}
            className="gradient-accent inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-95 disabled:opacity-50"
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {analyzing ? 'Analyzing Proof…' : 'Run Analysis'}
          </button>
        </div>
      </div>

      {/* Quick Load Scenarios */}
      {scenarios.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Quick Presets:
          </span>
          {scenarios.slice(0, 5).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onLoadScenario(s)}
              className="rounded-lg border border-indigo-200/80 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-400 hover:text-indigo-700"
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <div className="font-semibold">Analysis Error</div>
            <div className="text-xs text-rose-700">{error}</div>
          </div>
        </div>
      )}

      {/* Case Metadata */}
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card md:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Case ID
          </label>
          <input
            type="text"
            value={caseId}
            onChange={(e) => onChangeCaseId(e.target.value)}
            placeholder="CASE001"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            User Question
          </label>
          <input
            type="text"
            value={question}
            onChange={(e) => onChangeQuestion(e.target.value)}
            placeholder="Is Asha eligible for Nexa?"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Left: Add Document + Upload */}
        <section className="space-y-4 xl:col-span-2">
          {/* File Upload Card */}
          <div className="rounded-2xl border border-dashed border-indigo-300 bg-white p-5 shadow-card">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <FileUp className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-bold text-slate-900">Upload Document File</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Safely extract text from `.txt`, `.pdf`, or `.docx` (max 5 MB). Uses the selected document type below.
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                  {uploading ? 'Extracting…' : 'Choose File'}
                  <input
                    type="file"
                    accept=".txt,.pdf,.docx"
                    onChange={handleFileUpload}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
                {uploadStatus && (
                  <p className="mt-2 text-xs font-medium text-emerald-700">{uploadStatus}</p>
                )}
              </div>
            </div>
          </div>

          {/* Add Document Form */}
          <form
            onSubmit={handleAddDocument}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
          >
            <div className="flex items-center gap-2">
              <FilePlus2 className="h-4.5 w-4.5 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">Add Document Manually</h2>
            </div>

            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Document ID</label>
                <input
                  type="text"
                  value={docId}
                  onChange={(e) => setDocId(e.target.value)}
                  placeholder={`e.g. ${suggestNextId()}`}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Document Type</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                >
                  {DOC_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Title (optional)</label>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g. Controller of Exams Correction"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Document Content</label>
              <textarea
                rows={4}
                value={docText}
                onChange={(e) => setDocText(e.target.value)}
                placeholder="e.g. Asha has a CGPA of 7.2 and zero active backlogs."
                className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              {showAdvanced ? '− Hide advanced links & JSON' : '+ Add corrects / supersedes links or structured data'}
            </button>

            {showAdvanced && (
              <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Corrects ID
                    </label>
                    <input
                      type="text"
                      value={docCorrects}
                      onChange={(e) => setDocCorrects(e.target.value)}
                      placeholder="e.g. D3"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Supersedes ID
                    </label>
                    <input
                      type="text"
                      value={docSupersedes}
                      onChange={(e) => setDocSupersedes(e.target.value)}
                      placeholder="e.g. D1"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Structured Facts JSON (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={docDataJson}
                    onChange={(e) => setDocDataJson(e.target.value)}
                    placeholder='{"cgpa": 7.2, "active_backlogs": 0}'
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl border border-indigo-200 bg-indigo-50 py-2.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
            >
              Add Document to Case
            </button>
          </form>
        </section>

        {/* Right: Active Document Stack */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-card xl:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Case Documents ({documents.length})
              </h2>
              <p className="text-xs text-slate-500">
                Edit text inline to see how changing a single fact flips the decision.
              </p>
            </div>
            {documents.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeDocuments([])}
                className="text-xs font-semibold text-rose-600 hover:text-rose-800"
              >
                Clear All
              </button>
            )}
          </div>

          {documents.length === 0 ? (
            <div className="px-6 py-16 text-center text-xs text-slate-500">
              No documents in this case yet. Add one on the left, upload a file, or click{' '}
              <button
                type="button"
                onClick={onResetDemo}
                className="font-semibold text-indigo-600 underline"
              >
                Load Demo Case
              </button>
              .
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {documents.map((doc) => (
                <div key={doc.id} className="p-4 transition hover:bg-slate-50/70">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                        {doc.id}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${typeBadgeColor(doc.type)}`}
                      >
                        {doc.type}
                      </span>
                      {doc.title && (
                        <span className="text-xs font-semibold text-slate-700">{doc.title}</span>
                      )}
                      {doc.corrects && (
                        <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                          corrects → {doc.corrects}
                        </span>
                      )}
                      {doc.supersedes && (
                        <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                          supersedes → {doc.supersedes}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDoc(doc.id)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      title="Remove document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={doc.text}
                    onChange={(e) => handleUpdateDocText(doc.id, e.target.value)}
                    className="mt-2.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 outline-none transition focus:border-indigo-400"
                  />
                  {doc.data && Object.keys(doc.data).length > 0 && (
                    <div className="mt-1.5 font-mono text-[11px] text-slate-500">
                      data: {JSON.stringify(doc.data)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
