from fastapi import APIRouter, Depends
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.db.redis_client import cache_get_json, cache_set_json

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/overview")
async def get_dashboard_overview(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    cache_key = f"dashboard:overview:{user_id}"
    cached = await cache_get_json(cache_key)
    if cached:
        return {**cached, "cached": True}

    db = get_db()
    cursor = db.interviews.find({"user_id": user_id, "status": "Completed"}).sort("created_at", -1)
    sessions = await cursor.to_list(length=50)

    total = len(sessions)
    avg_score = round(sum(s.get("score", 0) for s in sessions) / total) if total else 0
    total_minutes = sum(s.get("duration_minutes", 0) for s in sessions)
    practice_hours = round(total_minutes / 60, 1)

    def _avg_sub(key: str) -> int:
        if not total:
            return 0
        return round(sum(s.get("sub_scores", {}).get(key, 0) for s in sessions) / total)

    trend = [
        {
            "label": s.get("date_label", f"#{idx + 1}"),
            "score": s.get("score", 0),
            "communication": s.get("sub_scores", {}).get("communication", 0),
        }
        for idx, s in enumerate(reversed(sessions[:7]))
    ]

    recent = [
        {
            "id": str(s["_id"]),
            "title": s.get("title", "Mock Interview"),
            "category": s.get("category", "Technical"),
            "role": s.get("role", "Software Engineer"),
            "date": s.get("date_label", ""),
            "score": s.get("score", 0),
            "status": s.get("status", "Completed"),
        }
        for s in sessions[:5]
    ]

    payload = {
        "kpis": {
            "total_interviews": total,
            "average_score": avg_score,
            "practice_time_hours": practice_hours,
            "streak_days": min(total, 7),
        },
        "performance_breakdown": {
            "overall": avg_score,
            "technical": _avg_sub("technical"),
            "communication": _avg_sub("communication"),
            "answer_quality": _avg_sub("completeness"),
        },
        "trend": trend,
        "recent_interviews": recent,
        "cached": False,
    }
    await cache_set_json(cache_key, payload)
    return payload
