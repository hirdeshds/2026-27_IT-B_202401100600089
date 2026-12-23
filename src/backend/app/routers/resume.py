from datetime import datetime, timezone
import hashlib
import sys
from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

SRC_ROOT = Path(__file__).resolve().parents[3]
if str(SRC_ROOT) not in sys.path:
    sys.path.append(str(SRC_ROOT))

from ai_engine import CohereInterviewEngine, extract_resume_text
from app.config import get_settings
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.db.redis_client import cache_get_json, cache_set_json

router = APIRouter(prefix="/api/resume", tags=["Resume Analyzer"])


@router.post("/analyze")
async def analyze_resume(
    target_role: str = Form("Backend Developer"),
    job_description: str = Form(...),
    resume_text_fallback: str | None = Form(default=None),
    file: UploadFile | None = File(default=None),
    current_user: dict = Depends(get_current_user),
):
    user_id = current_user["id"]
    extracted_text = ""
    file_name = "pasted-resume.txt"

    if file is not None:
        raw_bytes = await file.read()
        file_name = file.filename or "resume.pdf"
        extracted_text = extract_resume_text(raw_bytes, file_name)
    elif resume_text_fallback:
        extracted_text = resume_text_fallback.strip()

    if not extracted_text:
        raise HTTPException(
            status_code=400,
            detail="Provide either a PDF/DOCX resume file or resume text.",
        )

    # Fast Redis cache key by content hash + role + JD
    digest = hashlib.sha256(
        f"{user_id}:{target_role}:{job_description}:{extracted_text}".encode("utf-8")
    ).hexdigest()[:16]
    cache_key = f"resume:analysis:{digest}"
    cached = await cache_get_json(cache_key)
    if cached:
        return {**cached, "cached": True}

    settings = get_settings()
    engine = CohereInterviewEngine(
        api_key=settings.COHERE_API_KEY, model=settings.COHERE_MODEL
    )
    analysis = await engine.analyze_resume(
        resume_text=extracted_text,
        job_description=job_description,
        target_role=target_role,
    )

    doc = {
        "user_id": user_id,
        "file_name": file_name,
        "target_role": target_role,
        "job_description": job_description,
        "resume_text": extracted_text,
        **analysis,
        "created_at": datetime.now(timezone.utc),
    }
    db = get_db()
    res = await db.resumes.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)

    await cache_set_json(cache_key, doc)
    return {**doc, "cached": False}


@router.get("/latest")
async def get_latest_resume(current_user: dict = Depends(get_current_user)):
    db = get_db()
    doc = await db.resumes.find_one(
        {"user_id": current_user["id"]}, sort=[("created_at", -1)]
    )
    if not doc:
        return None
    doc["id"] = str(doc.pop("_id"))
    return doc
