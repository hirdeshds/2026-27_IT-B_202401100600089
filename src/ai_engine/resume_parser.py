import io
from pypdf import PdfReader
from docx import Document

MAX_PDF_PAGES = 25
MAX_EXTRACTED_CHARS = 50_000
PDF_SIGNATURE = b"%PDF-"
DOCX_ZIP_SIGNATURE = b"PK\x03\x04"


def validate_resume_signature(file_bytes: bytes, filename: str) -> str:
    """Validate file extension and magic-byte signature; returns normalized extension."""
    lower = (filename or "").lower().strip()
    if lower.endswith(".pdf"):
        if not file_bytes.startswith(PDF_SIGNATURE):
            raise ValueError("Invalid PDF file signature.")
        return ".pdf"
    if lower.endswith(".docx"):
        if not file_bytes.startswith(DOCX_ZIP_SIGNATURE):
            raise ValueError("Invalid DOCX file signature.")
        return ".docx"
    raise ValueError("Only PDF and DOCX resume files are supported.")


def extract_resume_text(file_bytes: bytes, filename: str) -> str:
    """Safely extract bounded plain text from validated PDF or DOCX bytes."""
    ext = validate_resume_signature(file_bytes, filename)

    try:
        if ext == ".pdf":
            reader = PdfReader(io.BytesIO(file_bytes))
            if len(reader.pages) > MAX_PDF_PAGES:
                raise ValueError(f"PDF exceeds maximum allowed {MAX_PDF_PAGES} pages.")
            chunks: list[str] = []
            total_len = 0
            for page in reader.pages:
                text = page.extract_text() or ""
                remaining = MAX_EXTRACTED_CHARS - total_len
                if remaining <= 0:
                    break
                chunks.append(text[:remaining])
                total_len += len(chunks[-1])
            return "\n".join(chunks).strip()[:MAX_EXTRACTED_CHARS]

        doc = Document(io.BytesIO(file_bytes))
        paragraphs: list[str] = []
        total_len = 0
        for p in doc.paragraphs:
            t = p.text.strip()
            if not t:
                continue
            remaining = MAX_EXTRACTED_CHARS - total_len
            if remaining <= 0:
                break
            paragraphs.append(t[:remaining])
            total_len += len(paragraphs[-1])
        return "\n".join(paragraphs).strip()[:MAX_EXTRACTED_CHARS]
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Unable to parse resume file. Ensure it is a valid PDF or DOCX.") from exc
