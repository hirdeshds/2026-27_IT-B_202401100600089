from app.core.interview_state import InterviewStatus
from app.db.redis_client import cache_delete_pattern
from app.repositories.interview_repository import InterviewRepository


async def invalidate_interview_caches(user_id: str, session_id: str) -> None:
    await cache_delete_pattern(f"dashboard:*:{user_id}*")
    await cache_delete_pattern(f"analytics:*:{user_id}*")
    await cache_delete_pattern(f"interview_report:{session_id}*")
    await cache_delete_pattern(f"live_session:{session_id}*")


async def list_user_interviews(
    repo: InterviewRepository,
    user_id: str,
    *,
    search: str = "",
    category: str = "All",
    sort_by: str = "date",
    sort_dir: str = "desc",
    page: int = 1,
    page_size: int = 10,
) -> dict:
    total, docs = await repo.list_paginated(
        user_id,
        search=search,
        category=category,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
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
                "status": d.get("status", InterviewStatus.COMPLETED.value),
            }
            for d in docs
        ],
    }
