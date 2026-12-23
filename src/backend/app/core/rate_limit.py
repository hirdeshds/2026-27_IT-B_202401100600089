from fastapi import HTTPException, Request, status
from app.db.redis_client import get_redis


def rate_limit(max_requests: int = 30, window_seconds: int = 60):
    """Distributed Redis fixed-window rate limiter dependency."""

    async def _limiter(request: Request) -> None:
        client_ip = request.client.host if request.client else "unknown"
        key = f"rl:{request.url.path}:{client_ip}"
        try:
            r = get_redis()
            count = await r.incr(key)
            if count == 1:
                await r.expire(key, window_seconds)
            if count > max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please slow down and try again.",
                )
        except HTTPException:
            raise
        except Exception:
            # Fail open if Redis is transiently unavailable
            return

    return _limiter
