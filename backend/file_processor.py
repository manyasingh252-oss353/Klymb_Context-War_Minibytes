"""
Safe file upload validation and text extraction for TXT, PDF, and DOCX files.

Security guarantees:
- Strictly allow-listed extensions (.txt, .pdf, .docx).
- Enforces configurable max file size (default 5 MB).
- Sanitizes filenames to prevent path traversal and dangerous characters.
- Never executes embedded scripts, macros, or shell commands.
- Optionally persists raw uploads isolated by sanitized case_id inside backend/storage/.
"""
from __future__ import annotations

import io
import os
import re
from pathlib import Path

from fastapi import HTTPException, UploadFile

ALLOWED_EXTENSIONS = {".txt", ".pdf", ".docx"}
MAX_TEXT_LENGTH = 20000


def get_max_upload_bytes() -> int:
    try:
        mb = float(os.getenv("MAX_UPLOAD_MB", "5"))
    except ValueError:
        mb = 5.0
    return int(max(0.5, min(mb, 25.0)) * 1024 * 1024)


def sanitize_filename(filename: str | None) -> str:
    if not filename:
        return "document.txt"
    # Strip any directory components (POSIX or Windows)
    base = os.path.basename(filename.replace("\\", "/"))
    # Remove null bytes and unsafe characters
    base = base.replace("\x00", "").strip()
    base = re.sub(r"[^A-Za-z0-9._\- ]+", "_", base)
    base = base.lstrip(".")
    if not base or base in {".", ".."}:
        return "document.txt"
    return base[:180]


def sanitize_case_id(case_id: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_\-]+", "_", (case_id or "case").strip())
    return (cleaned[:80] or "case")


def _extract_txt(content: bytes) -> str:
    for encoding in ("utf-8", "utf-8-sig", "latin-1"):
        try:
            return content.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise HTTPException(
        status_code=400,
        detail="Could not decode text file. Please upload UTF-8 encoded text.",
    )


def _extract_pdf(content: bytes) -> str:
    try:
        from pypdf import PdfReader
    except ImportError as exc:
        raise HTTPException(
            status_code=500,
            detail="PDF support requires pypdf to be installed on the server.",
        ) from exc

    try:
        reader = PdfReader(io.BytesIO(content))
        parts: list[str] = []
        for page in reader.pages[:50]:
            page_text = page.extract_text() or ""
            if page_text.strip():
                parts.append(page_text)
        extracted = "\n\n".join(parts).strip()
        if not extracted:
            raise HTTPException(
                status_code=400,
                detail=(
                    "No selectable text was found in this PDF. "
                    "Scanned image-only PDFs require OCR, which is not enabled."
                ),
            )
        return extracted
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Failed to read PDF file: {exc}",
        ) from exc


def _extract_docx(content: bytes) -> str:
    try:
        import docx
    except ImportError as exc:
        raise HTTPException(
            status_code=500,
            detail="DOCX support requires python-docx to be installed on the server.",
        ) from exc

    try:
        document = docx.Document(io.BytesIO(content))
        parts: list[str] = []
        for p in document.paragraphs:
            if p.text.strip():
                parts.append(p.text.strip())
        for table in document.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    parts.append(row_text)
        extracted = "\n".join(parts).strip()
        if not extracted:
            raise HTTPException(
                status_code=400,
                detail="No readable text was found in this DOCX document.",
            )
        return extracted
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Failed to read DOCX file: {exc}",
        ) from exc


async def read_and_extract_upload(upload: UploadFile) -> dict[str, str | int]:
    safe_name = sanitize_filename(upload.filename)
    ext = Path(safe_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Unsupported file type '{ext or 'unknown'}'. "
                "Allowed types: .txt, .pdf, .docx."
            ),
        )

    max_bytes = get_max_upload_bytes()
    content = await upload.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File '{safe_name}' exceeds the maximum upload size of {max_bytes // (1024 * 1024)} MB.",
        )
    if not content:
        raise HTTPException(
            status_code=400,
            detail=f"File '{safe_name}' is empty.",
        )

    if ext == ".txt":
        text = _extract_txt(content)
    elif ext == ".pdf":
        text = _extract_pdf(content)
    else:
        text = _extract_docx(content)

    text = text.replace("\x00", "").strip()
    if len(text) > MAX_TEXT_LENGTH:
        text = text[:MAX_TEXT_LENGTH]

    return {
        "filename": safe_name,
        "extension": ext,
        "size_bytes": len(content),
        "text": text,
    }
