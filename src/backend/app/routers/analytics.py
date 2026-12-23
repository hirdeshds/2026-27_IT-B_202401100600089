from collections import defaultdict
from fastapi import APIRouter, Depends, Query
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.db.redis_client import cache_get_json, cache_set_json

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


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

    db = get_db()
    sessions = await (
        db.interviews.find({"user_id": user_id, "status": "Completed"})
        .sort("created_at", 1)
        .to_list(length=100)
    )

    limit = 7 if period == "weekly" else 20
    recent = sessions[-limit:]

    series = [
        {
            "label": s.get("date_label", f"S{i + 1}"),
            "score": s.get("score", 0),
            "technical": s.get("sub_scores", {}).get("technical", 0),
            "behavioral": s.get("sub_scores", {}).get("relevance", 0),
            "communication": s.get("sub_scores", {}).get("communication", 0),
        }
        for i, s in enumerate(recent)
    ]

    topic_scores: dict[str, list[int]] = defaultdict(list)
    for s in sessions:
        for ans in s.get("answers", []):
            topic = ans.get("topic")
            if topic:
                topic_scores[topic].append(int(ans.get("score", 0)))

    topic_avgs = [
        {
            "topic": topic,
            "score": round(sum(vals) / len(vals)),
            "sessions": len(vals),
        }
        for topic, vals in topic_scores.items()
    ]
    topic_avgs.sort(key=lambda x: x["score"], reverse=True)

    tech_sessions = [s for s in sessions if s.get("category") == "Technical"]
    beh_sessions = [s for s in sessions if s.get("category") == "HR / Behavioral"]

    payload = {
        "period": period,
        "series": series,
        "technical_avg": round(
            sum(s.get("score", 0) for s in tech_sessions) / len(tech_sessions)
        )
        if tech_sessions
        else 0,
        "behavioral_avg": round(
            sum(s.get("score", 0) for s in beh_sessions) / len(beh_sessions)
        )
        if beh_sessions
        else 0,
        "strongest_topics": topic_avgs[:3],
        "topics_to_improve": list(reversed(topic_avgs[-3:])) if len(topic_avgs) > 1 else [],
        "cached": False,
    }
    await cache_set_json(cache_key, payload)
    return payload
