import asyncio
from datetime import datetime, timezone
import hashlib
import sys
from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

SRC_ROOT = Path(__file__).resolve().parents[3]
if str(SRC_ROOT) not in sys.path:
    sys.path.append(str(SRC_ROOT))

from ai_engine import CohereInterviewEngine, ResumeRAGPipeline, extract_resume_text
from app.config import get_settings
from app.core.rate_limit import rate_limit
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.db.redis_client import cache_get_json, cache_set_json

router = APIRouter(prefix="/api/resume", tags=["Resume Analyzer"])

MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
UPLOAD_CHUNK_SIZE = 64 * 1024  # 64 KB
MAX_JOB_DESCRIPTION_CHARS = 10_000
MAX_RESUME_TEXT_CHARS = 50_000
PARSE_TIMEOUT_SECONDS = 10.0


async def _read_bounded_upload(file: UploadFile, max_bytes: int = MAX_UPLOAD_BYTES) -> bytes:
    """Stream upload in chunks so oversized files are rejected without buffering into memory."""
    buf = bytearray()
    while True:
        chunk = await file.read(UPLOAD_CHUNK_SIZE)
        if not chunk:
            break
        if len(buf) + len(chunk) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Resume file exceeds the 5 MB size limit.",
            )
        buf.extend(chunk)
    return bytes(buf)


@router.post(
    "/analyze",
    dependencies=[Depends(rate_limit(10, 60, scope="ip_and_user", fail_closed=True))],
)
async def analyze_resume(
    target_role: str = Form("Backend Developer"),
    job_description: str = Form(...),
    resume_text_fallback: str | None = Form(default=None),
    file: UploadFile | None = File(default=None),
    current_user: dict = Depends(get_current_user),
):
    if len(job_description) > MAX_JOB_DESCRIPTION_CHARS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Job description must be at most {MAX_JOB_DESCRIPTION_CHARS} characters.",
        )

    user_id = current_user["id"]
    extracted_text = ""
    file_name = "pasted-resume.txt"

    if file is not None:
        raw_bytes = await _read_bounded_upload(file)
        file_name = file.filename or "resume.pdf"
        try:
            extracted_text = await asyncio.wait_for(
                asyncio.to_thread(extract_resume_text, raw_bytes, file_name),
                timeout=PARSE_TIMEOUT_SECONDS,
            )
        except asyncio.TimeoutError as exc:
            raise HTTPException(
                status_code=status.HTTP_408_REQUEST_TIMEOUT,
                detail="Resume parsing timed out. Please upload a simpler PDF or DOCX.",
            ) from exc
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            ) from exc
    elif resume_text_fallback:
        extracted_text = resume_text_fallback.strip()[:MAX_RESUME_TEXT_CHARS]

    if not extracted_text:
        raise HTTPException(
            status_code=400,
            detail="Provide either a PDF/DOCX resume file or resume text.",
        )

    digest = hashlib.sha256(
        f"{user_id}:{target_role}:{job_description}:{extracted_text}".encode("utf-8")
    ).hexdigest()[:16]
    cache_key = f"resume:analysis:{digest}"
    cached = await cache_get_json(cache_key)
    if cached:
        return {**cached, "cached": True}

    settings = get_settings()
    rag = ResumeRAGPipeline(
        api_key=settings.COHERE_API_KEY,
        embed_model=settings.COHERE_EMBED_MODEL,
    )
    rag_chunks = await rag.index_resume(extracted_text)
    retrieved_chunks = await rag.retrieve_relevant_chunks(
        query=f"{target_role}\n{job_description}",
        indexed_chunks=rag_chunks,
        top_k=4,
    )

    engine = CohereInterviewEngine(
        api_key=settings.COHERE_API_KEY, model=settings.COHERE_MODEL
    )
    analysis = await engine.analyze_resume(
        resume_text=extracted_text,
        job_description=job_description,
        target_role=target_role,
        retrieved_chunks=retrieved_chunks,
    )

    doc = {
        "user_id": user_id,
        "file_name": file_name,
        "target_role": target_role,
        "job_description": job_description,
        "resume_text": extracted_text,
        "rag_chunks": rag_chunks,
        "ai_usage": engine.last_telemetry.model_dump() if engine.last_telemetry else None,
        **analysis,
        "created_at": datetime.now(timezone.utc),
    }
    db = get_db()
    res = await db.resumes.insert_one(doc)

    # Return clean response without embedding vectors
    response_doc = {k: v for k, v in doc.items() if k not in ("_id", "rag_chunks")}
    response_doc["id"] = str(res.inserted_id)

    await cache_set_json(cache_key, response_doc)
    return {**response_doc, "cached": False}


@router.get("/latest")
async def get_latest_resume(current_user: dict = Depends(get_current_user)):
    db = get_db()
    doc = await db.resumes.find_one(
        {"user_id": current_user["id"]},
        {"rag_chunks": 0},
        sort=[("created_at", -1)],
    )
    if not doc:
        return None
    doc["id"] = str(doc.pop("_id"))
    return doc
