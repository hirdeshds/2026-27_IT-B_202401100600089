from datetime import datetime, timezone
import sys
from pathlib import Path
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, Query

# Allow importing src/ai_engine when running from src/backend
SRC_ROOT = Path(__file__).resolve().parents[3]
if str(SRC_ROOT) not in sys.path:
    sys.path.append(str(SRC_ROOT))

from ai_engine import CohereInterviewEngine, ResumeRAGPipeline, compute_communication_metrics
from app.config import get_settings
from app.core.rate_limit import rate_limit
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.db.redis_client import cache_delete_pattern, cache_get_json, cache_set_json
from app.models.schemas import StartInterviewRequest, SubmitAnswerRequest

router = APIRouter(prefix="/api/interviews", tags=["Interviews"])


def _parse_object_id(raw_id: str) -> ObjectId:
    try:
        return ObjectId(raw_id)
    except InvalidId as exc:
        raise HTTPException(status_code=400, detail="Invalid session ID format.") from exc


def _engine() -> CohereInterviewEngine:
    settings = get_settings()
    return CohereInterviewEngine(api_key=settings.COHERE_API_KEY, model=settings.COHERE_MODEL)


@router.post("/start", dependencies=[Depends(rate_limit(20, 60))])
async def start_interview(
    payload: StartInterviewRequest,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    user_id = current_user["id"]
    resume_context_chunks: list[str] | None = None
    settings = get_settings()
    if payload.use_resume:
        latest_resume = await db.resumes.find_one(
            {"user_id": user_id}, sort=[("created_at", -1)]
        )
        if latest_resume:
            rag_chunks = latest_resume.get("rag_chunks") or []
            if rag_chunks:
                rag = ResumeRAGPipeline(
                    api_key=settings.COHERE_API_KEY,
                    embed_model=settings.COHERE_EMBED_MODEL,
                )
                resume_context_chunks = await rag.retrieve_relevant_chunks(
                    query=f"{payload.role} {payload.category} {payload.difficulty}",
                    indexed_chunks=rag_chunks,
                    top_k=4,
                )
            elif latest_resume.get("resume_text"):
                resume_context_chunks = [latest_resume["resume_text"][:1800]]

    engine = _engine()
    questions = await engine.generate_questions(
        role=payload.role,
        category=payload.category,
        experience_level=payload.experience_level,
        difficulty=payload.difficulty,
        count=payload.question_count,
        resume_context_chunks=resume_context_chunks,
    )

    now = datetime.now(timezone.utc)
    session_doc = {
        "user_id": user_id,
        "title": f"{payload.category} · {payload.role}",
        "category": payload.category,
        "role": payload.role,
        "experience_level": payload.experience_level,
        "difficulty": payload.difficulty,
        "duration_minutes": payload.duration_minutes,
        "status": "In Progress",
        "questions": [
            {"id": f"q{i + 1}", "question": q["question"], "topic": q["topic"]}
            for i, q in enumerate(questions)
        ],
        "answers": [],
        "created_at": now,
        "date_label": now.strftime("%b %d, %Y"),
    }
    res = await db.interviews.insert_one(session_doc)
    session_id = str(res.inserted_id)

    # Store active session in Redis for low-latency live interview state
    await cache_set_json(
        f"live_session:{session_id}",
        {"session_id": session_id, "user_id": user_id, "questions": session_doc["questions"]},
        ttl_seconds=get_settings().LIVE_SESSION_TTL_SECONDS,
    )
    return {"session_id": session_id, "questions": session_doc["questions"]}


@router.post("/{session_id}/answer")
async def submit_answer(
    session_id: str,
    payload: SubmitAnswerRequest,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    session = await db.interviews.find_one(
        {"_id": _parse_object_id(session_id), "user_id": current_user["id"]}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    questions = session.get("questions", [])
    if payload.question_index >= len(questions):
        raise HTTPException(status_code=400, detail="Invalid question_index.")

    q_item = questions[payload.question_index]
    measured = compute_communication_metrics(
        transcript=payload.answer_text,
        duration_seconds=payload.duration_seconds,
        pause_count=payload.pause_count,
        longest_pause_seconds=payload.longest_pause_seconds,
    )

    engine = _engine()
    ai_eval = await engine.evaluate_answer(
        role=session["role"],
        category=session["category"],
        question=q_item["question"],
        topic=q_item["topic"],
        answer=payload.answer_text,
    )

    answer_record = {
        "id": q_item["id"],
        "question": q_item["question"],
        "topic": q_item["topic"],
        "candidate_answer": payload.answer_text,
        "duration_seconds": round(payload.duration_seconds),
        "measured": {
            "speaking_speed_wpm": measured.speaking_speed_wpm,
            "filler_word_count": measured.filler_word_count,
            "pause_count": measured.pause_count,
            "longest_pause_seconds": measured.longest_pause_seconds,
        },
        **ai_eval,
    }

    await db.interviews.update_one(
        {"_id": ObjectId(session_id)},
        {"$push": {"answers": answer_record}},
    )
    return answer_record


@router.post("/{session_id}/complete")
async def complete_interview(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    user_id = current_user["id"]
    session = await db.interviews.find_one({"_id": _parse_object_id(session_id), "user_id": user_id})
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    answers = session.get("answers", [])
    count = max(1, len(answers))

    avg_score = round(sum(a.get("score", 0) for a in answers) / count)
    sub_scores = {
        "technical": round(sum(a.get("technical", 0) for a in answers) / count),
        "communication": round(sum(a.get("communication", 0) for a in answers) / count),
        "relevance": round(sum(a.get("relevance", 0) for a in answers) / count),
        "completeness": round(sum(a.get("completeness", 0) for a in answers) / count),
    }

    measured_comm = {
        "speaking_speed_wpm": round(
            sum(a.get("measured", {}).get("speaking_speed_wpm", 0) for a in answers) / count
        ),
        "average_response_seconds": round(
            sum(a.get("duration_seconds", 0) for a in answers) / count
        ),
        "filler_word_count": sum(
            a.get("measured", {}).get("filler_word_count", 0) for a in answers
        ),
        "pause_count": sum(a.get("measured", {}).get("pause_count", 0) for a in answers),
        "longest_pause_seconds": max(
            [a.get("measured", {}).get("longest_pause_seconds", 0.0) for a in answers] or [0.0]
        ),
    }

    engine = _engine()
    summary = await engine.generate_session_summary(
        role=session["role"],
        category=session["category"],
        qa_results=answers,
        measured_comm=measured_comm,
    )

    total_mins = max(1, round(sum(a.get("duration_seconds", 0) for a in answers) / 60))
    update_fields = {
        "title": summary["title"],
        "status": "Completed",
        "score": avg_score,
        "duration_minutes": total_mins,
        "duration": f"{total_mins} min",
        "sub_scores": sub_scores,
        "measured_communication": measured_comm,
        "ai_feedback": {
            "overall_assessment": summary["overall_assessment"],
            "strengths": summary["strengths"],
            "improvements": summary["improvements"],
            "communication_qualitative": summary["communication_qualitative"],
        },
        "completed_at": datetime.now(timezone.utc),
    }

    await db.interviews.update_one({"_id": ObjectId(session_id)}, {"$set": update_fields})
    await cache_delete_pattern(f"dashboard:*:{user_id}*")
    await cache_delete_pattern(f"analytics:*:{user_id}*")
    await cache_delete_pattern(f"live_session:{session_id}*")

    return {"id": session_id, **update_fields, "questions": answers}


@router.get("")
async def list_interviews(
    search: str = Query(default=""),
    category: str = Query(default="All"),
    sort_by: str = Query(default="date"),
    sort_dir: str = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    query: dict = {"user_id": current_user["id"]}
    if category != "All":
        query["category"] = category
    if search.strip():
        query["$or"] = [
            {"title": {"$regex": search.strip(), "$options": "i"}},
            {"role": {"$regex": search.strip(), "$options": "i"}},
        ]

    sort_field = "score" if sort_by == "score" else "created_at"
    direction = -1 if sort_dir == "desc" else 1
    total = await db.interviews.count_documents(query)
    docs = (
        await db.interviews.find(query)
        .sort(sort_field, direction)
        .skip((page - 1) * page_size)
        .limit(page_size)
        .to_list(length=page_size)
    )

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            {
                "id": str(d["_id"]),
                "title": d.get("title", ""),
                "category": d.get("category", ""),
                "role": d.get("role", ""),
                "date": d.get("date_label", ""),
                "duration": d.get("duration", "0 min"),
                "score": d.get("score", 0),
                "status": d.get("status", "Completed"),
            }
            for d in docs
        ],
    }


@router.get("/{session_id}")
async def get_interview_report(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    cache_key = f"interview_report:{session_id}"
    cached = await cache_get_json(cache_key)
    if cached and cached.get("user_id") == current_user["id"]:
        return cached

    db = get_db()
    doc = await db.interviews.find_one(
        {"_id": _parse_object_id(session_id), "user_id": current_user["id"]}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Interview report not found.")

    doc["id"] = str(doc.pop("_id"))
    doc["questions"] = doc.pop("answers", [])
    await cache_set_json(cache_key, doc)
    return doc


@router.delete("/{session_id}")
async def delete_interview(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    user_id = current_user["id"]
    res = await db.interviews.delete_one({"_id": _parse_object_id(session_id), "user_id": user_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    await cache_delete_pattern(f"dashboard:*:{user_id}*")
    await cache_delete_pattern(f"analytics:*:{user_id}*")
    await cache_delete_pattern(f"interview_report:{session_id}*")
    return {"deleted": True, "id": session_id}
