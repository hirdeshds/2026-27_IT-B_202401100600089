import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import logging
from fastapi import FastAPI, Request, Response, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.db.mongo import close_mongo, connect_mongo, get_db
from app.db.redis_client import cache_delete_pattern, close_redis, connect_redis, get_redis
from app.routers import analytics, auth, dashboard, interviews, resume, settings, webrtc

logger = logging.getLogger("interviewai")
_shutting_down = False


async def _purge_expired_accounts_loop():
    """Periodically purge accounts whose 24-hour deletion grace period has expired."""
    while not _shutting_down:
        try:
            db = get_db()
            now = datetime.now(timezone.utc)
            expired = await db.users.find(
                {"deletion_execute_at": {"$lte": now}}
            ).to_list(length=50)
            for u in expired:
                uid = str(u["_id"])
                await db.interviews.delete_many({"user_id": uid})
                await db.resumes.delete_many({"user_id": uid})
                await db.users.delete_one({"_id": u["_id"]})
                await cache_delete_pattern(f"dashboard:*:{uid}*")
                await cache_delete_pattern(f"analytics:*:{uid}*")
        except Exception as exc:
            logger.warning("Account cleanup sweep error: %s", exc)
        await asyncio.sleep(300)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global _shutting_down
    _shutting_down = False
    await connect_mongo()
    await connect_redis()
    cleanup_task = asyncio.create_task(_purge_expired_accounts_loop())
    try:
        yield
    finally:
        # Mark readiness probe unhealthy first so load balancers drain traffic cleanly
        _shutting_down = True
        cleanup_task.cancel()
        await close_redis()
        await close_mongo()


app_settings = get_settings()
app = FastAPI(
    title=app_settings.APP_NAME,
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(interviews.router)
app.include_router(resume.router)
app.include_router(analytics.router)
app.include_router(settings.router)
app.include_router(webrtc.router)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    logger.warning("Validation error: %s", exc.errors())
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": "Please check your input and try again."},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled server error: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Something went wrong on our end. Please try again shortly."},
    )


@app.get("/health/live", tags=["Health"])
async def liveness_probe():
    return {"status": "alive"}


@app.get("/health/ready", tags=["Health"])
async def readiness_probe(response: Response):
    if _shutting_down:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {"status": "draining"}

    db_ok = False
    redis_ok = False
    try:
        await get_db().command("ping")
        db_ok = True
    except Exception:
        db_ok = False

    try:
        await get_redis().ping()
        redis_ok = True
    except Exception:
        redis_ok = False

    if not (db_ok and redis_ok):
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return {
        "status": "ready" if (db_ok and redis_ok) else "degraded",
        "mongodb": db_ok,
        "redis": redis_ok,
    }


@app.get("/health", tags=["Health"])
async def health_check(response: Response):
    ready = await readiness_probe(response)
    return {
        **ready,
        "llm_provider": "cohere",
        "cohere_configured": bool(
            app_settings.COHERE_API_KEY
            and app_settings.COHERE_API_KEY != "your-cohere-api-key-here"
        ),
    }
