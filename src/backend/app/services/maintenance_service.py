import asyncio
from datetime import datetime, timedelta, timezone
import logging
from app.db.mongo import get_db
from app.db.redis_client import cache_delete_pattern
from app.repositories.interview_repository import InterviewRepository

logger = logging.getLogger("interviewai.maintenance")

EVALUATION_STUCK_SECONDS = 120
SWEEP_TIMEOUT_SECONDS = 15.0


async def run_maintenance_sweep() -> dict[str, int]:
    """Idempotent background sweep for expired interviews, stuck evaluations, and deleted accounts."""
    db = get_db()
    now = datetime.now(timezone.utc)
    repo = InterviewRepository(db)

    expired_sessions = await repo.expire_stale_sessions(now)
    recovered_evals = await repo.recover_stuck_evaluations(
        now - timedelta(seconds=EVALUATION_STUCK_SECONDS)
    )

    expired_accounts = await db.users.find(
        {"deletion_execute_at": {"$lte": now}},
        {"_id": 1},
    ).to_list(length=50)

    purged_accounts = 0
    for user in expired_accounts:
        uid = str(user["_id"])
        await db.interviews.delete_many({"user_id": uid})
        await db.resumes.delete_many({"user_id": uid})
        res = await db.users.delete_one({"_id": user["_id"]})
        if res.deleted_count:
            purged_accounts += 1
        await cache_delete_pattern(f"dashboard:*:{uid}*")
        await cache_delete_pattern(f"analytics:*:{uid}*")

    if expired_sessions or recovered_evals or purged_accounts:
        logger.info(
            "Maintenance sweep expired_sessions=%d recovered_evals=%d purged_accounts=%d",
            expired_sessions,
            recovered_evals,
            purged_accounts,
        )
    return {
        "expired_sessions": expired_sessions,
        "recovered_evals": recovered_evals,
        "purged_accounts": purged_accounts,
    }


async def maintenance_loop(is_shutting_down) -> None:
    while not is_shutting_down():
        try:
            await asyncio.wait_for(run_maintenance_sweep(), timeout=SWEEP_TIMEOUT_SECONDS)
        except Exception as exc:
            logger.warning("Maintenance sweep error: %s", exc)
        await asyncio.sleep(300)
