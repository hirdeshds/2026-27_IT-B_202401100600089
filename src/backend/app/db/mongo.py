from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from app.config import get_settings

_client: AsyncIOMotorClient | None = None
_db: AsyncIOMotorDatabase | None = None


async def connect_mongo() -> None:
    global _client, _db
    settings = get_settings()
    _client = AsyncIOMotorClient(
        settings.MONGODB_URI,
        serverSelectionTimeoutMS=5000,
        maxPoolSize=100,
        minPoolSize=10,
        retryWrites=True,
    )
    _db = _client[settings.MONGODB_DB_NAME]
    await _client.admin.command("ping")

    # Compound indexes aligned with system design query patterns
    await _db.users.create_index("email", unique=True)
    await _db.users.create_index("deletion_execute_at", sparse=True)
    await _db.interviews.create_index([("user_id", 1), ("created_at", -1)])
    await _db.interviews.create_index([("user_id", 1), ("status", 1), ("created_at", -1)])
    await _db.interviews.create_index([("status", 1), ("expires_at", 1)])
    await _db.resumes.create_index([("user_id", 1), ("created_at", -1)])


async def close_mongo() -> None:
    global _client, _db
    if _client is not None:
        _client.close()
        _client = None
        _db = None


def get_db() -> AsyncIOMotorDatabase:
    if _db is None:
        raise RuntimeError("MongoDB is not initialized.")
    return _db
