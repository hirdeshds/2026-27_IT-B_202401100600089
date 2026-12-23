import io
from pypdf import PdfReader
from docx import Document


def extract_resume_text(file_bytes: bytes, filename: str) -> str:
    """Extract plain text from uploaded PDF or DOCX resume bytes."""
    lower = (filename or "").lower()
    if lower.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages).strip()

    if lower.endswith(".docx"):
        doc = Document(io.BytesIO(file_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        return "\n".join(paragraphs).strip()

    try:
        return file_bytes.decode("utf-8", errors="ignore").strip()
    except Exception as exc:
        raise ValueError(f"Unsupported resume file format: {filename}") from exc
