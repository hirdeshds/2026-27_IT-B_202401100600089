from datetime import datetime, timezone
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.core.interview_state import InterviewStatus


class InterviewRepository:
    """Data-access layer for MongoDB interviews collection."""

    def __init__(self, db: AsyncIOMotorDatabase) -> None:
        self.collection = db.interviews

    async def find_owned(self, oid: ObjectId, user_id: str) -> dict | None:
        return await self.collection.find_one({"_id": oid, "user_id": user_id})

    async def list_paginated(
        self,
        user_id: str,
        *,
        search: str = "",
        category: str = "All",
        sort_by: str = "date",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 10,
    ) -> tuple[int, list[dict]]:
        query: dict = {"user_id": user_id}
        if category != "All":
            query["category"] = category
        if search.strip():
            query["$or"] = [
                {"title": {"$regex": search.strip(), "$options": "i"}},
                {"role": {"$regex": search.strip(), "$options": "i"}},
            ]

        sort_field = "score" if sort_by == "score" else "created_at"
        direction = -1 if sort_dir == "desc" else 1
        total = await self.collection.count_documents(query)
        docs = (
            await self.collection.find(
                query,
                {
                    "title": 1,
                    "category": 1,
                    "role": 1,
                    "date_label": 1,
                    "duration": 1,
                    "score": 1,
                    "status": 1,
                },
            )
            .sort(sort_field, direction)
            .skip((page - 1) * page_size)
            .limit(page_size)
            .to_list(length=page_size)
        )
        return total, docs

    async def delete_owned(self, oid: ObjectId, user_id: str) -> bool:
        res = await self.collection.delete_one({"_id": oid, "user_id": user_id})
        return res.deleted_count > 0

    async def expire_stale_sessions(self, now: datetime | None = None) -> int:
        ref = now or datetime.now(timezone.utc)
        res = await self.collection.update_many(
            {
                "status": {
                    "$in": [
                        InterviewStatus.CREATED.value,
                        InterviewStatus.IN_PROGRESS.value,
                        "In Progress",
                    ]
                },
                "expires_at": {"$lte": ref},
            },
            {"$set": {"status": InterviewStatus.EXPIRED.value, "expired_at": ref}},
        )
        return int(res.modified_count)

    async def recover_stuck_evaluations(self, cutoff: datetime) -> int:
        res = await self.collection.update_many(
            {
                "status": InterviewStatus.EVALUATING.value,
                "evaluating_started_at": {"$lte": cutoff},
            },
            {
                "$set": {
                    "status": InterviewStatus.FAILED.value,
                    "failed_at": datetime.now(timezone.utc),
                }
            },
        )
        return int(res.modified_count)
