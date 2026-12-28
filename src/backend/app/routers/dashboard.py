from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from app.core.interview_state import InterviewStatus
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.db.redis_client import cache_get_json, cache_set_json

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

COMPLETED_STATUSES = [InterviewStatus.COMPLETED.value, "Completed"]


def compute_practice_streak_days(
    iso_dates: list[str],
    today: date | None = None,
) -> int:
    """Count consecutive UTC calendar practice days ending today or yesterday."""
    if not iso_dates:
        return 0
    unique_days: set[date] = set()
    for raw in iso_dates:
        try:
            unique_days.add(date.fromisoformat(raw[:10]))
        except ValueError:
            continue
    if not unique_days:
        return 0

    ref = today or datetime.now(timezone.utc).date()
    if ref not in unique_days:
        yesterday = ref - timedelta(days=1)
        if yesterday not in unique_days:
            return 0
        cursor = yesterday
    else:
        cursor = ref

    streak = 0
    while cursor in unique_days:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


@router.get("/overview")
async def get_dashboard_overview(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    cache_key = f"dashboard:overview:{user_id}"
    cached = await cache_get_json(cache_key)
    if cached:
        return {**cached, "cached": True}

    db = get_db()
    pipeline = [
        {"$match": {"user_id": user_id, "status": {"$in": COMPLETED_STATUSES}}},
        {"$addFields": {"effective_date": {"$ifNull": ["$completed_at", "$created_at"]}}},
        {
            "$facet": {
                "summary": [
                    {
                        "$group": {
                            "_id": None,
                            "total": {"$sum": 1},
                            "avg_score": {"$avg": "$score"},
                            "total_minutes": {"$sum": "$duration_minutes"},
                            "avg_technical": {"$avg": "$sub_scores.technical"},
                            "avg_communication": {"$avg": "$sub_scores.communication"},
                            "avg_completeness": {"$avg": "$sub_scores.completeness"},
                        }
                    }
                ],
                "trend": [
                    {"$sort": {"effective_date": -1}},
                    {"$limit": 7},
                    {
                        "$project": {
                            "_id": 0,
                            "date_label": 1,
                            "score": 1,
                            "communication": "$sub_scores.communication",
                        }
                    },
                ],
                "recent": [
                    {"$sort": {"effective_date": -1}},
                    {"$limit": 5},
                    {
                        "$project": {
                            "title": 1,
                            "category": 1,
                            "role": 1,
                            "date_label": 1,
                            "score": 1,
                            "status": 1,
                        }
                    },
                ],
                "practice_days": [
                    {
                        "$project": {
                            "_id": 0,
                            "day": {
                                "$dateToString": {
                                    "format": "%Y-%m-%d",
                                    "date": "$effective_date",
                                }
                            },
                        }
                    },
                    {"$group": {"_id": "$day"}},
                ],
            }
        },
    ]

    agg_res = await db.interviews.aggregate(pipeline).to_list(length=1)
    facets = agg_res[0] if agg_res else {}
    summary = (facets.get("summary") or [{}])[0]

    total = int(summary.get("total") or 0)
    avg_score = round(summary.get("avg_score") or 0)
    practice_hours = round((summary.get("total_minutes") or 0) / 60, 1)

    day_list = [d["_id"] for d in facets.get("practice_days", []) if d.get("_id")]
    streak_days = compute_practice_streak_days(day_list)

    trend_docs = list(reversed(facets.get("trend", [])))
    trend = [
        {
            "label": t.get("date_label", f"#{idx + 1}"),
            "score": round(t.get("score") or 0),
            "communication": round(t.get("communication") or 0),
        }
        for idx, t in enumerate(trend_docs)
    ]

    recent = [
        {
            "id": str(s["_id"]),
            "title": s.get("title", "Mock Interview"),
            "category": s.get("category", "Technical"),
            "role": s.get("role", "Software Engineer"),
            "date": s.get("date_label", ""),
            "score": round(s.get("score") or 0),
            "status": s.get("status", InterviewStatus.COMPLETED.value),
        }
        for s in facets.get("recent", [])
    ]

    payload = {
        "kpis": {
            "total_interviews": total,
            "average_score": avg_score,
            "practice_time_hours": practice_hours,
            "streak_days": streak_days,
        },
        "performance_breakdown": {
            "overall": avg_score,
            "technical": round(summary.get("avg_technical") or 0),
            "communication": round(summary.get("avg_communication") or 0),
            "answer_quality": round(summary.get("avg_completeness") or 0),
        },
        "trend": trend,
        "recent_interviews": recent,
        "cached": False,
    }
    await cache_set_json(cache_key, payload)
    return payload
