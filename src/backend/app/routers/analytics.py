from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Query
from app.core.interview_state import InterviewStatus
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.db.redis_client import cache_get_json, cache_set_json

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])

COMPLETED_STATUSES = [InterviewStatus.COMPLETED.value, "Completed"]


def get_period_cutoff(period: str, now: datetime | None = None) -> datetime:
    ref = now or datetime.now(timezone.utc)
    days = 7 if period == "weekly" else 30
    return ref - timedelta(days=days)


@router.get("")
async def get_analytics(
    period: str = Query(default="weekly", pattern="^(weekly|monthly)$"),
    current_user: dict = Depends(get_current_user),
):
    user_id = current_user["id"]
    cache_key = f"analytics:{period}:{user_id}"
    cached = await cache_get_json(cache_key)
    if cached:
        return {**cached, "cached": True}

    cutoff = get_period_cutoff(period)
    db = get_db()

    pipeline = [
        {"$match": {"user_id": user_id, "status": {"$in": COMPLETED_STATUSES}}},
        {"$addFields": {"effective_date": {"$ifNull": ["$completed_at", "$created_at"]}}},
        {"$match": {"effective_date": {"$gte": cutoff}}},
        {
            "$facet": {
                "series": [
                    {"$sort": {"effective_date": 1}},
                    {"$limit": 30},
                    {
                        "$project": {
                            "_id": 0,
                            "date_label": 1,
                            "score": 1,
                            "technical": "$sub_scores.technical",
                            "behavioral": "$sub_scores.relevance",
                            "communication": "$sub_scores.communication",
                        }
                    },
                ],
                "categories": [
                    {
                        "$group": {
                            "_id": "$category",
                            "avg_score": {"$avg": "$score"},
                        }
                    }
                ],
                "topics": [
                    {"$unwind": "$answers"},
                    {
                        "$group": {
                            "_id": "$answers.topic",
                            "score": {"$avg": "$answers.score"},
                            "sessions": {"$sum": 1},
                        }
                    },
                    {"$match": {"_id": {"$ne": None}}},
                    {"$sort": {"score": -1}},
                ],
            }
        },
    ]

    agg_res = await db.interviews.aggregate(pipeline).to_list(length=1)
    facets = agg_res[0] if agg_res else {}

    series = [
        {
            "label": s.get("date_label", f"S{i + 1}"),
            "score": round(s.get("score") or 0),
            "technical": round(s.get("technical") or 0),
            "behavioral": round(s.get("behavioral") or 0),
            "communication": round(s.get("communication") or 0),
        }
        for i, s in enumerate(facets.get("series", []))
    ]

    cat_map = {
        c["_id"]: round(c.get("avg_score") or 0)
        for c in facets.get("categories", [])
        if c.get("_id")
    }

    topic_avgs = [
        {
            "topic": t["_id"],
            "score": round(t.get("score") or 0),
            "sessions": int(t.get("sessions") or 0),
        }
        for t in facets.get("topics", [])
    ]

    payload = {
        "period": period,
        "series": series,
        "technical_avg": cat_map.get("Technical", 0),
        "behavioral_avg": cat_map.get("HR / Behavioral", 0),
        "strongest_topics": topic_avgs[:3],
        "topics_to_improve": list(reversed(topic_avgs[-3:])) if len(topic_avgs) > 1 else [],
        "cached": False,
    }
    await cache_set_json(cache_key, payload)
    return payload
