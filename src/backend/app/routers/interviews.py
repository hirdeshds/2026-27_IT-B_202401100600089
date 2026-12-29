from datetime import datetime, timedelta, timezone
import logging
import sys
from pathlib import Path
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status

# Allow importing src/ai_engine when running from src/backend
SRC_ROOT = Path(__file__).resolve().parents[3]
if str(SRC_ROOT) not in sys.path:
    sys.path.append(str(SRC_ROOT))

from ai_engine import (
    CohereInterviewEngine,
    ResumeRAGPipeline,
    calibrate_evaluation_scores,
    compute_communication_metrics,
)
from app.config import get_settings
from app.core.interview_state import (
    InterviewStatus,
    assert_valid_transition,
    normalize_status,
)
from app.core.rate_limit import rate_limit
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.db.redis_client import (
    cache_delete_pattern,
    cache_get_json,
    cache_set_json,
    get_redis,
)
from app.models.schemas import StartInterviewRequest, SubmitAnswerRequest
from app.repositories.interview_repository import InterviewRepository
from app.services.interview_service import invalidate_interview_caches, list_user_interviews

logger = logging.getLogger("interviewai.interviews")
router = APIRouter(prefix="/api/interviews", tags=["Interviews"])


def _parse_object_id(raw_id: str) -> ObjectId:
    try:
        return ObjectId(raw_id)
    except InvalidId as exc:
        raise HTTPException(status_code=400, detail="Invalid session ID format.") from exc


def _engine() -> CohereInterviewEngine:
    settings = get_settings()
    return CohereInterviewEngine(api_key=settings.COHERE_API_KEY, model=settings.COHERE_MODEL)


async def _invalidate_user_interview_caches(user_id: str, session_id: str) -> None:
    await invalidate_interview_caches(user_id, session_id)


@router.post(
    "/start",
    dependencies=[Depends(rate_limit(20, 60, scope="ip_and_user", fail_closed=True))],
)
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

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(seconds=settings.LIVE_SESSION_TTL_SECONDS)

    # Create session in CREATED state first, then transition CREATED -> IN_PROGRESS after generation
    session_doc = {
        "user_id": user_id,
        "title": f"{payload.category} · {payload.role}",
        "category": payload.category,
        "role": payload.role,
        "experience_level": payload.experience_level,
        "difficulty": payload.difficulty,
        "resume_context_summary": "\n".join(resume_context_chunks or [])[:1500],
        "duration_minutes": payload.duration_minutes,
        "status": InterviewStatus.CREATED.value,
        "questions": [],
        "answers": [],
        "created_at": now,
        "expires_at": expires_at,
        "date_label": now.strftime("%b %d, %Y"),
    }
    res = await db.interviews.insert_one(session_doc)
    session_id = str(res.inserted_id)

    try:
        engine = _engine()
        questions = await engine.generate_questions(
            role=payload.role,
            category=payload.category,
            experience_level=payload.experience_level,
            difficulty=payload.difficulty,
            count=payload.question_count,
            resume_context_chunks=resume_context_chunks,
        )
        formatted_questions = [
            {"id": f"q{i + 1}", "question": q["question"], "topic": q["topic"]}
            for i, q in enumerate(questions)
        ]
    except Exception as exc:
        await db.interviews.update_one(
            {"_id": res.inserted_id, "status": InterviewStatus.CREATED.value},
            {"$set": {"status": InterviewStatus.FAILED.value, "updated_at": datetime.now(timezone.utc)}},
        )
        logger.exception("Question generation failed session=%s err=%s", session_id, exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to generate interview questions right now. Please try again.",
        ) from exc

    updated = await db.interviews.find_one_and_update(
        {"_id": res.inserted_id, "user_id": user_id, "status": InterviewStatus.CREATED.value},
        {
            "$set": {
                "status": InterviewStatus.IN_PROGRESS.value,
                "questions": formatted_questions,
                "started_at": datetime.now(timezone.utc),
            }
        },
    )
    if not updated:
        raise HTTPException(status_code=409, detail="Interview session could not be started.")

    await cache_set_json(
        f"live_session:{session_id}",
        {"session_id": session_id, "user_id": user_id, "questions": formatted_questions},
        ttl_seconds=settings.LIVE_SESSION_TTL_SECONDS,
    )
    return {
        "session_id": session_id,
        "status": InterviewStatus.IN_PROGRESS.value,
        "questions": formatted_questions,
    }


@router.post(
    "/{session_id}/answer",
    dependencies=[Depends(rate_limit(60, 60, scope="ip_and_user", fail_closed=True))],
)
async def submit_answer(
    session_id: str,
    payload: SubmitAnswerRequest,
    idempotency_key_header: str | None = Header(default=None, alias="Idempotency-Key"),
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    user_id = current_user["id"]
    oid = _parse_object_id(session_id)
    idem_key = (idempotency_key_header or payload.idempotency_key or "").strip() or None

    # 1. Fast idempotency check in Redis before touching MongoDB or Cohere
    if idem_key:
        cached_ans = await cache_get_json(f"idem:answer:{session_id}:{idem_key}")
        if cached_ans and cached_ans.get("_user_id") == user_id:
            return {k: v for k, v in cached_ans.items() if k != "_user_id"}

    session = await db.interviews.find_one({"_id": oid, "user_id": user_id})
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    current_status = normalize_status(session.get("status"))
    expires_at = session.get("expires_at")
    if expires_at is not None:
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expires_at and current_status in {
            InterviewStatus.CREATED,
            InterviewStatus.IN_PROGRESS,
        }:
            await db.interviews.update_one(
                {"_id": oid, "status": session.get("status")},
                {"$set": {"status": InterviewStatus.EXPIRED.value}},
            )
            raise HTTPException(status_code=409, detail="Interview session has expired.")

    if current_status != InterviewStatus.IN_PROGRESS:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot submit answers when interview is {current_status.value}.",
        )

    existing_answers = session.get("answers", [])
    if idem_key:
        for ans in existing_answers:
            if ans.get("idempotency_key") == idem_key:
                return ans

    questions = session.get("questions", [])
    if payload.question_index >= len(questions):
        raise HTTPException(status_code=400, detail="Invalid question_index.")

    # Enforce strict sequential answering and prevent duplicate question submissions
    if payload.question_index < len(existing_answers):
        raise HTTPException(
            status_code=409,
            detail="An answer has already been submitted for this question.",
        )
    if payload.question_index > len(existing_answers):
        raise HTTPException(
            status_code=409,
            detail="Previous questions must be answered in sequence.",
        )

    # Acquire short-lived Redis lock per (session_id, question_index) to block concurrent races
    lock_key = f"lock:answer:{session_id}:{payload.question_index}"
    lock_acquired = False
    try:
        redis = get_redis()
        lock_acquired = bool(await redis.set(lock_key, "1", nx=True, ex=30))
        if not lock_acquired:
            raise HTTPException(
                status_code=409,
                detail="Answer submission for this question is already in progress.",
            )
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Redis lock unavailable for answer submission: %s", exc)

    try:
        q_item = questions[payload.question_index]
        measured = compute_communication_metrics(
            transcript=payload.answer_text,
            duration_seconds=payload.duration_seconds,
            pause_count=payload.pause_count,
            longest_pause_seconds=payload.longest_pause_seconds,
        )

        engine = _engine()
        raw_eval = await engine.evaluate_answer(
            role=session["role"],
            category=session["category"],
            question=q_item["question"],
            topic=q_item["topic"],
            answer=payload.answer_text,
        )
        ai_eval = calibrate_evaluation_scores(
            category=session["category"],
            ai_eval=raw_eval,
            speaking_speed_wpm=measured.speaking_speed_wpm,
            filler_word_count=measured.filler_word_count,
        )
        telemetry = engine.last_telemetry.model_dump() if engine.last_telemetry else None

        answer_record = {
            "id": q_item["id"],
            "question_index": payload.question_index,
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
        if telemetry:
            answer_record["ai_usage"] = telemetry
        if idem_key:
            answer_record["idempotency_key"] = idem_key

        next_idx = payload.question_index + 1
        now_utc = datetime.now(timezone.utc)
        answer_record["answered_at"] = now_utc.isoformat()
        answer_record["difficulty"] = session.get("difficulty", "Medium")
        set_updates: dict = {"updated_at": now_utc}

        if next_idx < len(questions):
            next_q = dict(questions[next_idx])
            prior_questions = [
                str(q.get("question", ""))
                for q in questions[: next_idx]
                if q.get("question")
            ]
            qa_history = [
                {
                    "question": a.get("question", ""),
                    "answer": a.get("candidate_answer", "")[:500],
                    "score": a.get("score", 0),
                }
                for a in session.get("answers", [])
            ]
            current_diff = str(session.get("difficulty", "Medium"))
            try:
                followup = await engine.generate_followup_question(
                    role=session.get("role", "Software Engineer"),
                    category=session.get("category", "Technical"),
                    experience_level=session.get("experience_level", "Intermediate"),
                    difficulty=current_diff,
                    previous_question=q_item["question"],
                    previous_topic=q_item["topic"],
                    previous_answer=payload.answer_text,
                    previous_score=int(ai_eval.get("score", 70)),
                    previous_questions=prior_questions,
                    previous_qa_history=qa_history,
                    resume_context=session.get("resume_context_summary") or None,
                )
                if isinstance(followup, dict) and isinstance(followup.get("question"), str):
                    candidate_q = followup["question"].strip()
                    if candidate_q.lower() not in {p.strip().lower() for p in prior_questions}:
                        next_q["question"] = candidate_q
                    if isinstance(followup.get("topic"), str) and followup["topic"].strip():
                        next_q["topic"] = followup["topic"].strip()

                    adj = followup.get("difficulty_adjustment", "maintain")
                    diff_ladder = ["Easy", "Medium", "Hard"]
                    cur_pos = diff_ladder.index(current_diff) if current_diff in diff_ladder else 1
                    if adj == "increase" and cur_pos < 2:
                        current_diff = diff_ladder[cur_pos + 1]
                    elif adj == "decrease" and cur_pos > 0:
                        current_diff = diff_ladder[cur_pos - 1]
                    next_q["difficulty"] = current_diff
                    set_updates["difficulty"] = current_diff
                    set_updates[f"questions.{next_idx}"] = next_q

                    answer_record["next_question_reason"] = followup.get("next_question_reason", "")
                    answer_record["difficulty_adjustment"] = adj
                    answer_record["missing_concepts"] = followup.get("missing_concepts", [])
                    answer_record["strengths"] = followup.get("strengths", [])
                    answer_record["weaknesses"] = followup.get("weaknesses", [])
            except Exception as followup_err:
                logger.warning(
                    "Adaptive follow-up generation fell back to planned question session=%s err=%s",
                    session_id,
                    type(followup_err).__name__,
                )
            answer_record["next_question"] = next_q

        # Atomic conditional update prevents concurrent duplicate writes
        cond_filter: dict = {
            "_id": oid,
            "user_id": user_id,
            "status": {"$in": [InterviewStatus.IN_PROGRESS.value, "In Progress"]},
            "answers.question_index": {"$ne": payload.question_index},
        }
        if idem_key:
            cond_filter["answers.idempotency_key"] = {"$ne": idem_key}

        upd = await db.interviews.update_one(
            cond_filter,
            {"$push": {"answers": answer_record}, "$set": set_updates},
        )
        if upd.modified_count == 0:
            raise HTTPException(
                status_code=409,
                detail="Answer could not be saved because the question was already answered or session state changed.",
            )

        if idem_key:
            await cache_set_json(
                f"idem:answer:{session_id}:{idem_key}",
                {**answer_record, "_user_id": user_id},
                ttl_seconds=3600,
            )

        await cache_delete_pattern(f"interview_report:{session_id}*")
        return answer_record
    finally:
        if lock_acquired:
            try:
                await get_redis().delete(lock_key)
            except Exception:
                pass


@router.post("/{session_id}/complete")
async def complete_interview(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    user_id = current_user["id"]
    oid = _parse_object_id(session_id)
    now = datetime.now(timezone.utc)

    # Atomically claim EVALUATING state only if owned, in valid state, and has >= 1 answer
    claimed = await db.interviews.find_one_and_update(
        {
            "_id": oid,
            "user_id": user_id,
            "status": {
                "$in": [
                    InterviewStatus.IN_PROGRESS.value,
                    "In Progress",
                    InterviewStatus.FAILED.value,
                ]
            },
            "answers.0": {"$exists": True},
        },
        {
            "$set": {
                "status": InterviewStatus.EVALUATING.value,
                "evaluating_started_at": now,
            }
        },
    )

    if not claimed:
        existing = await db.interviews.find_one({"_id": oid, "user_id": user_id})
        if not existing:
            raise HTTPException(status_code=404, detail="Interview session not found.")
        cur_status = normalize_status(existing.get("status"))
        if cur_status in {
            InterviewStatus.COMPLETED,
            InterviewStatus.CANCELLED,
            InterviewStatus.EXPIRED,
            InterviewStatus.EVALUATING,
            InterviewStatus.CREATED,
        }:
            raise HTTPException(
                status_code=409,
                detail=f"Cannot complete interview from state {cur_status.value}.",
            )
        if not existing.get("answers"):
            raise HTTPException(
                status_code=400,
                detail="Submit at least one answer before completing the interview.",
            )
        raise HTTPException(status_code=409, detail="Interview completion already in progress.")

    answers = claimed.get("answers", [])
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

    try:
        engine = _engine()
        summary = await engine.generate_session_summary(
            role=claimed["role"],
            category=claimed["category"],
            qa_results=answers,
            measured_comm=measured_comm,
        )
    except Exception as exc:
        # Never leave session stuck in EVALUATING: transition EVALUATING -> FAILED
        await db.interviews.update_one(
            {"_id": oid, "user_id": user_id, "status": InterviewStatus.EVALUATING.value},
            {
                "$set": {
                    "status": InterviewStatus.FAILED.value,
                    "failed_at": datetime.now(timezone.utc),
                }
            },
        )
        await _invalidate_user_interview_caches(user_id, session_id)
        logger.exception("Final evaluation failed session=%s err=%s", session_id, exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Final evaluation failed. You can retry completing this interview.",
        ) from exc

    total_mins = max(1, round(sum(a.get("duration_seconds", 0) for a in answers) / 60))
    completed_at = datetime.now(timezone.utc)
    update_fields = {
        "title": summary["title"],
        "status": InterviewStatus.COMPLETED.value,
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
        "completed_at": completed_at,
    }

    finalized = await db.interviews.update_one(
        {"_id": oid, "user_id": user_id, "status": InterviewStatus.EVALUATING.value},
        {"$set": update_fields},
    )
    if finalized.modified_count == 0:
        raise HTTPException(status_code=409, detail="Interview state changed during evaluation.")

    await _invalidate_user_interview_caches(user_id, session_id)
    return {"id": session_id, **update_fields, "questions": answers}


@router.post("/{session_id}/cancel")
async def cancel_interview(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    user_id = current_user["id"]
    oid = _parse_object_id(session_id)

    existing = await db.interviews.find_one({"_id": oid, "user_id": user_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    assert_valid_transition(existing.get("status"), InterviewStatus.CANCELLED)

    upd = await db.interviews.update_one(
        {
            "_id": oid,
            "user_id": user_id,
            "status": {
                "$in": [
                    InterviewStatus.CREATED.value,
                    InterviewStatus.IN_PROGRESS.value,
                    "In Progress",
                    InterviewStatus.FAILED.value,
                ]
            },
        },
        {
            "$set": {
                "status": InterviewStatus.CANCELLED.value,
                "cancelled_at": datetime.now(timezone.utc),
            }
        },
    )
    if upd.modified_count == 0:
        raise HTTPException(status_code=409, detail="Interview cannot be cancelled in its current state.")

    await _invalidate_user_interview_caches(user_id, session_id)
    return {"id": session_id, "status": InterviewStatus.CANCELLED.value}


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
    repo = InterviewRepository(get_db())
    return await list_user_interviews(
        repo,
        current_user["id"],
        search=search,
        category=category,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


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

    # Only cache terminal COMPLETED reports so in-progress/evaluating sessions never serve stale data
    if normalize_status(doc.get("status")) == InterviewStatus.COMPLETED:
        await cache_set_json(cache_key, doc)
    return doc


@router.delete("/{session_id}")
async def delete_interview(
    session_id: str,
    current_user: dict = Depends(get_current_user),
):
    repo = InterviewRepository(get_db())
    user_id = current_user["id"]
    deleted = await repo.delete_owned(_parse_object_id(session_id), user_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    await _invalidate_user_interview_caches(user_id, session_id)
    return {"deleted": True, "id": session_id}
