import logging
from typing import Literal
from fastapi import HTTPException, Request, status
from app.core.security import decode_access_token
from app.db.redis_client import get_redis

logger = logging.getLogger("interviewai.rate_limit")


def _extract_subject(request: Request) -> str | None:
    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        return None
    token = auth.split(" ", 1)[1].strip()
    if not token:
        return None
    try:
        payload = decode_access_token(token)
        return str(payload.get("sub")) if payload.get("sub") else None
    except Exception:
        return None


def rate_limit(
    max_requests: int = 30,
    window_seconds: int = 60,
    *,
    scope: Literal["ip", "user", "ip_and_user"] = "ip",
    fail_closed: bool = True,
):
    """Distributed Redis fixed-window rate limiter with explicit failure policy."""

    async def _limiter(request: Request) -> None:
        client_ip = request.client.host if request.client else "unknown"
        user_sub = _extract_subject(request) if scope in {"user", "ip_and_user"} else None

        keys: list[str] = []
        if scope in {"ip", "ip_and_user"} or not user_sub:
            keys.append(f"rl:ip:{request.url.path}:{client_ip}")
        if scope in {"user", "ip_and_user"} and user_sub:
            keys.append(f"rl:user:{request.url.path}:{user_sub}")

        try:
            r = get_redis()
            for key in keys:
                count = await r.incr(key)
                if count == 1:
                    await r.expire(key, window_seconds)
                if count > max_requests:
                    ttl = await r.ttl(key)
                    retry_after = str(max(1, int(ttl) if ttl and ttl > 0 else window_seconds))
                    logger.warning(
                        "Rate limit exceeded path=%s key=%s count=%s limit=%s",
                        request.url.path,
                        key,
                        count,
                        max_requests,
                    )
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail="Too many requests. Please slow down and try again.",
                        headers={"Retry-After": retry_after},
                    )
        except HTTPException:
            raise
        except Exception as exc:
            logger.error("Redis rate limiter failure path=%s err=%s", request.url.path, exc)
            if fail_closed:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Service temporarily unavailable. Please try again shortly.",
                    headers={"Retry-After": "30"},
                ) from exc
            return

    return _limiter
