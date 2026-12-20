# AI Usage & Design Log (`PROMPTS.md`)

## 1. Initial Backend Prompt
> "Build ProofCheck Problem 1. My coding level: beginner. Preferred approach: hybrid. Start with the complete backend implementation and explain how to run it."

## 2. Full-Stack Transformation Prompt
> "Transform ProofCheck into a complete, deployment-ready Context War AI Agent with React + Vite + TypeScript + Tailwind frontend, modular FastAPI backend, hybrid LLM + deterministic decision engine, minimal evidence selection, 100-point hackathon scoring formula, Test Laboratory, file upload support (.txt/.pdf/.docx), automated tests, security guardrails, and GitHub/Render/Vercel deployment setup."

## 3. Core Architectural Decisions
- **Hybrid AI Separation of Concerns**:
  - Optional LLM (`ai_extractor.py`) may ONLY extract candidate structured facts (`minimum_cgpa`, `zero_active_backlogs`, `cgpa`, `active_backlogs`) from unstructured *authoritative* documents whose facts are missing.
  - Informal messages/emails are NEVER sent to the LLM.
  - Final decisions, precedence, conflict checks, disqualifiers, and minimal citations are computed strictly by deterministic Python code (`decision_engine.py`, `evidence_selector.py`).
  - Works seamlessly without any API key (`deterministic_fallback`).
- **Policy Precedence & Audit Trail**:
  - Final policies override drafts; draft-only policies do not establish authoritative requirements.
  - `supersedes` and `corrects` chains resolve to the newest official version and preserve an explicit audit trail.
  - Prompt-injection phrases in untrusted text are flagged (`prompt_injection_detected: true`) and never obeyed.
- **Minimal Evidence Selection**:
  - Uses exact minimum set-cover search (greedy fallback for large sets) so a single combined record beats multiple redundant records, irrelevant/superseded/untrusted docs are excluded, duplicates are impossible, and citations are capped at 5 IDs.
- **Honest Confidence & Scoring**:
  - Confidence (`high`, `medium`, `low`) is derived deterministically from evidence completeness and consistency — never invented by an LLM.
  - Official scoring formula: `40 pts decision + 120 * matching_ids / (submitted_count + expected_count)` (max `60 pts` evidence = `100 pts` total; invalid responses score `0`). Always notes that real evaluation requires the judge's expected evidence set.
- **Security**:
  - Strict extension allow-list (`.txt`, `.pdf`, `.docx`), max size enforcement, filename sanitization against path traversal, no code execution from uploaded files, no secrets exposed in frontend code.

## 4. Bugs Caught & Fixed During Automated Verification
- Regex extractor in `document_processor.py` originally missed `"is revised to 7.4"` in `official_correction` wording. Updated CGPA and backlog regexes to support chained phrasing (`is/was/has been revised|updated|corrected|changed to`), resolving the failure and bringing the suite to **31/31 passing tests**.

## 5. Known Limitations
- Scanned image-only PDFs require OCR, which is not enabled in this version.
- Cryptographic signature/authenticity verification of uploaded official documents is not implemented.
- Complex multi-clause legal policies beyond CGPA and active backlogs should be passed with structured `data` fields or extended extraction rules.
