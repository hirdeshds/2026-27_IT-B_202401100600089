from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db.mongo import close_mongo, connect_mongo, get_db
from app.db.redis_client import close_redis, connect_redis, get_redis
from app.routers import analytics, auth, dashboard, interviews, resume, settings, webrtc


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await connect_mongo()
    await connect_redis()
    try:
        yield
    finally:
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


@app.get("/health", tags=["Health"])
async def health_check():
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

    return {
        "status": "ok" if (db_ok and redis_ok) else "degraded",
        "mongodb": db_ok,
        "redis": redis_ok,
        "llm_provider": "cohere",
        "cohere_configured": bool(
            app_settings.COHERE_API_KEY
            and app_settings.COHERE_API_KEY != "your-cohere-api-key-here"
        ),
    }
