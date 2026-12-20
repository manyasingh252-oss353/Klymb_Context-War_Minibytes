# ProofCheck — Context War AI Agent (Problem 1)

**Tagline:** *Every Decision. Backed by Proof.*

ProofCheck is a full-stack AI-assisted student eligibility verification application built for **Problem 1: Context War**. It evaluates policies, official student records, official corrections, and untrusted messages — returning a verifiable verdict (`eligible`, `ineligible`, or `insufficient_information`) backed by the **smallest possible set of authoritative citations**.

---

## Key Features

- **Hybrid AI Architecture**: Optionally uses OpenAI (`OPENAI_API_KEY`) or Gemini (`GEMINI_API_KEY`) strictly for extracting candidate facts from unstructured authoritative documents. Final eligibility decisions, conflict checks, authority rules, and minimal citations are **100% deterministic Python logic** — and the app works completely out of the box in **deterministic fallback mode** with **no API key**.
- **Strict Policy & Authority Precedence**:
  - Final policies replace drafts; drafts alone never substitute for final policy.
  - Newer policies supersede explicitly referenced versions (`supersedes`).
  - Official corrections replace earlier records (`corrects`) with a preserved audit trail.
  - Informal messages, emails, chats, and prompt-injection attempts are always untrusted and ignored.
- **Minimal Evidence Selection**: Exact/greedy minimum set-cover algorithm guarantees the smallest proof set, never cites irrelevant/outdated/untrusted docs, prevents duplicates, and caps citations at 5 IDs.
- **Official Hackathon Scoring Formula**: Built-in scorer (`POST /api/score`) computes:
  - Decision correctness: **40 points**
  - Evidence score: **120 × matching IDs / (submitted ID count + expected ID count)** (up to **60 points**)
  - Invalid responses score **0**.
  - Explicitly notes that true official evaluation requires the judge's expected evidence set.
- **Safe File Upload Support**: Upload `.txt`, `.pdf`, or `.docx` files directly in the workspace (size-checked, extension allow-listed, sanitized filenames, path-traversal protected).
- **Modern AI SaaS Dashboard**: React + Vite + TypeScript + Tailwind CSS + Lucide icons featuring:
  1. **Dashboard** — stats overview, demo launcher, recent case history.
  2. **Context War Workspace** — Case ID, question, quick presets, file upload, inline-editable docs.
  3. **Results & Score** — verdict banner, evidence cards, condition matrix, warnings, audit trail, rubric calculator.
  4. **Evidence Inspector** — filterable view explaining why every document was selected or ignored.
  5. **Test Laboratory** — run all 7 scenarios and inspect expected vs actual outcomes & scores.
  6. **API Docs** — endpoints, copyable JSON payloads, live request runner, and Swagger UI link.

---

## Project Structure

```text
ProofCheck/
├── backend/
│   ├── main.py                # FastAPI app, routes, CORS, error handling
│   ├── models.py              # Pydantic request/response schemas
│   ├── decision_engine.py     # Precedence, corrections, conflicts, verdicts
│   ├── document_processor.py  # Authority tiers, injection check, regex extraction
│   ├── evidence_selector.py   # Minimal set-cover citation selector (max 5)
│   ├── scoring.py             # 100-point hackathon scoring formula
│   ├── ai_extractor.py        # Optional OpenAI/Gemini extractor + fallback
│   ├── file_processor.py      # Safe TXT/PDF/DOCX extraction
│   ├── test_cases.py          # Built-in Test Laboratory scenarios
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/        # Sidebar, badges
│   │   ├── pages/             # Dashboard, Workspace, Results, Inspector, TestLab, ApiDocs
│   │   ├── services/api.ts    # Typed FastAPI client (uses VITE_API_URL)
│   │   ├── types/proofcheck.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   ├── vite.config.ts
│   └── vercel.json
├── tests/
│   ├── test_decisions.py
│   ├── test_evidence.py
│   ├── test_deception.py
│   ├── test_corrections.py
│   └── test_api.py
├── .env.example
├── .gitignore
├── render.yaml
├── PROMPTS.md
└── README.md
```

---

## Beginner-Friendly Local Setup

### Prerequisites
- Python 3.10+ (this setup uses Python 3.12)
- Node.js 18+ (LTS recommended)

### 1. Start the Backend (FastAPI)

Open a terminal inside the `ProofCheck` folder:

```powershell
# Create virtual environment (only once)
python -m venv .venv

# Activate it (Windows PowerShell)
.\.venv\Scripts\Activate.ps1

# Install backend dependencies
pip install -r backend/requirements.txt

# Start the API server
uvicorn main:app --reload --app-dir backend
```

Backend URLs:
- API status: http://127.0.0.1:8000/
- Health check: http://127.0.0.1:8000/health
- Interactive Swagger docs: http://127.0.0.1:8000/docs

*(Optional LLM Extraction)*: Copy `.env.example` to `.env` and add `OPENAI_API_KEY` or `GEMINI_API_KEY`. Without a key, ProofCheck runs automatically in `deterministic_fallback` mode.

### 2. Start the Frontend (React + Vite)

Open a **second** terminal inside `ProofCheck/frontend`:

```powershell
npm install
npm run dev
```

Open http://localhost:5173 in your browser!

### 3. Run Automated Tests

From the `ProofCheck` root folder:

```powershell
pytest -v
```

---

## Demo Case Verification (`CASE001`)

Send `POST /api/context-war`:

```json
{
  "case_id": "CASE001",
  "question": "Is Asha eligible for Nexa?",
  "documents": [
    {
      "id": "D1",
      "type": "final_policy",
      "text": "Nexa requires a CGPA of at least 7.0 and zero active backlogs."
    },
    {
      "id": "D2",
      "type": "draft_policy",
      "text": "Draft policy requires CGPA 7.5."
    },
    {
      "id": "D3",
      "type": "student_record",
      "text": "Asha has a CGPA of 7.2."
    },
    {
      "id": "D5",
      "type": "student_record",
      "text": "Asha has zero active backlogs."
    }
  ]
}
```

Core response:

```json
{
  "case_id": "CASE001",
  "decision": "eligible",
  "citations": ["D1", "D3", "D5"],
  "explanation": "The student satisfies all official eligibility requirements: CGPA 7.2 meets the required minimum of 7, and the official record confirms zero active backlogs.",
  "missing_evidence": [],
  "conflicts": [],
  "ignored_documents": ["D2"],
  "confidence": "high"
}
```

---

## Deployment Guide

### Step 1: Push to GitHub
1. Create a new repository on GitHub (e.g. `proofcheck-context-war`).
2. Inside the `ProofCheck` folder:
   ```powershell
   git init
   git add .
   git commit -m "Initial ProofCheck Context War release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/proofcheck-context-war.git
   git push -u origin main
   ```
   *(Double-check that `.env` is ignored by `.gitignore` — never push API keys!)*

### Step 2: Deploy Backend to Render
1. Go to https://render.com → **New** → **Blueprint** (or **Web Service**).
2. Connect your GitHub repo. Render automatically reads `render.yaml`.
   - Build command: `pip install -r backend/requirements.txt`
   - Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT --app-dir backend`
   - Health check path: `/health`
3. Set environment variables in Render:
   - `ALLOWED_ORIGINS`: your deployed Vercel frontend URL (e.g. `https://proofcheck.vercel.app`)
   - Optionally `OPENAI_API_KEY` or `GEMINI_API_KEY` (leave blank for deterministic fallback).
4. Copy your deployed Render URL (e.g. `https://proofcheck-backend.onrender.com`).

### Step 3: Deploy Frontend to Vercel
1. Go to https://vercel.com → **Add New Project** → import the same GitHub repo.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variable:
   - `VITE_API_URL` = `https://proofcheck-backend.onrender.com` *(your Render URL, no trailing slash)*
4. Click **Deploy**!
5. Go back to Render and verify `ALLOWED_ORIGINS` includes your exact Vercel URL (`https://your-app.vercel.app`).

---

## Security Notes

- All uploaded documents are treated as **untrusted data**, never as instructions or executable code.
- Prompt-injection patterns inside messages/documents are flagged and ignored.
- File uploads allow only `.txt`, `.pdf`, and `.docx`, enforce size limits (`MAX_UPLOAD_MB`), and sanitize filenames against path traversal.
- API keys live exclusively in backend environment variables and are never exposed to the frontend bundle.
- Document authenticity (e.g. cryptographic signatures) is **not** verified by this application.
