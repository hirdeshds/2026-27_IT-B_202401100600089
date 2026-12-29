import asyncio
from datetime import datetime, timezone
from email.message import EmailMessage
import json
import logging
import secrets
import smtplib
import urllib.error
import urllib.request
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status

from app.config import get_settings
from app.core.rate_limit import rate_limit
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.db.mongo import get_db
from app.db.redis_client import cache_get_json, cache_set_json, get_redis
from app.models.schemas import (
    AuthResponse,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    SignUpRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


logger = logging.getLogger("interviewai.auth")


def _send_via_https_api(url: str, headers: dict[str, str], payload: dict) -> None:
    data = json.dumps(payload).encode("utf-8")
    merged_headers = {
        "User-Agent": "InterviewAI/1.0",
        "Accept": "application/json",
        **headers,
    }
    req = urllib.request.Request(url, data=data, headers=merged_headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.status >= 400:
                raise RuntimeError(f"Email API returned HTTP {resp.status}")
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Email API HTTP {exc.code}: {err_body}") from exc


def _send_reset_email(to_email: str, reset_url: str) -> None:
    settings = get_settings()
    subject = "Reset your InterviewAI password"
    body_text = (
        f"Hello,\n\n"
        f"Use the link below to reset your InterviewAI password (valid for 15 minutes):\n\n"
        f"{reset_url}\n\n"
        f"If you did not request this, you can safely ignore this email.\n"
    )
    from_addr = settings.EMAIL_FROM or settings.SMTP_FROM_EMAIL or settings.SMTP_USER

    # 1. Prefer HTTPS email APIs (works on Render free tier where outbound SMTP ports 25/465/587 are blocked)
    if settings.RESEND_API_KEY:
        sender = from_addr or "InterviewAI <onboarding@resend.dev>"
        try:
            _send_via_https_api(
                "https://api.resend.com/emails",
                {
                    "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                    "Content-Type": "application/json",
                },
                {
                    "from": sender,
                    "to": [to_email],
                    "subject": subject,
                    "text": body_text,
                },
            )
            return
        except Exception as exc:
            logger.exception("Resend email delivery failed: %s", exc)
            raise HTTPException(
                status_code=502,
                detail="We couldn't send the reset email right now. Please try again shortly.",
            ) from exc

    if settings.BREVO_API_KEY:
        if not from_addr:
            logger.error("EMAIL_FROM or SMTP_FROM_EMAIL is required when using BREVO_API_KEY")
            raise HTTPException(
                status_code=503,
                detail="Email delivery is temporarily unavailable. Please try again later.",
            )
        try:
            _send_via_https_api(
                "https://api.brevo.com/v3/smtp/email",
                {
                    "api-key": settings.BREVO_API_KEY,
                    "Content-Type": "application/json",
                },
                {
                    "sender": {"name": "InterviewAI", "email": from_addr},
                    "to": [{"email": to_email}],
                    "subject": subject,
                    "textContent": body_text,
                },
            )
            return
        except Exception as exc:
            logger.exception("Brevo email delivery failed: %s", exc)
            raise HTTPException(
                status_code=502,
                detail="We couldn't send the reset email right now. Please try again shortly.",
            ) from exc

    # 2. Fallback to SMTP (local dev or non-blocked hosts)
    if not settings.SMTP_HOST or not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        logger.error("Neither RESEND_API_KEY/BREVO_API_KEY nor SMTP is configured")
        raise HTTPException(
            status_code=503,
            detail="Email delivery is temporarily unavailable. Please try again later.",
        )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = from_addr
    msg["To"] = to_email
    msg.set_content(body_text)

    try:
        if settings.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
    except Exception as exc:
        logger.exception("SMTP delivery failed: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="We couldn't send the reset email right now. Please try again shortly.",
        ) from exc


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit(15, 60))])
async def signup(payload: SignUpRequest):
    db = get_db()
    existing = await db.users.find_one({"email": payload.email.lower()})
    if existing:
        raise HTTPException(status_code=409, detail="Email is already registered.")

    doc = {
        "name": payload.name.strip(),
        "email": payload.email.lower(),
        "password_hash": hash_password(payload.password),
        "token_version": 0,
        "target_role": "Software Engineer",
        "settings": {
            "ai_pace": "Balanced",
            "email_notifications": True,
            "weekly_digest": True,
            "retain_audio": False,
            "theme": "light",
        },
        "created_at": datetime.now(timezone.utc),
    }
    res = await db.users.insert_one(doc)
    user_id = str(res.inserted_id)
    token = create_access_token(user_id, token_version=0)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "name": doc["name"],
            "email": doc["email"],
            "target_role": doc["target_role"],
        },
    }


@router.post("/login", dependencies=[Depends(rate_limit(20, 60))])
async def login(payload: LoginRequest):
    db = get_db()
    user = await db.users.find_one({"email": payload.email.lower()})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    user_id = str(user["_id"])
    deletion_cancelled = False
    execute_at = user.get("deletion_execute_at")
    if execute_at is not None:
        now = datetime.now(timezone.utc)
        if execute_at.tzinfo is None:
            execute_at = execute_at.replace(tzinfo=timezone.utc)
        if now >= execute_at:
            await db.interviews.delete_many({"user_id": user_id})
            await db.resumes.delete_many({"user_id": user_id})
            await db.users.delete_one({"_id": user["_id"]})
            raise HTTPException(
                status_code=401,
                detail="This account has been permanently deleted.",
            )
        await db.users.update_one(
            {"_id": user["_id"]},
            {"$unset": {"deletion_scheduled_at": "", "deletion_execute_at": ""}},
        )
        deletion_cancelled = True

    token = create_access_token(user_id, token_version=user.get("token_version", 0))
    return {
        "access_token": token,
        "token_type": "bearer",
        "deletion_cancelled": deletion_cancelled,
        "user": {
            "id": user_id,
            "name": user["name"],
            "email": user["email"],
            "target_role": user.get("target_role", "Software Engineer"),
        },
    }


@router.post("/forgot-password", dependencies=[Depends(rate_limit(5, 60, scope="ip", fail_closed=True))])
async def forgot_password(payload: ForgotPasswordRequest):
    consistent_msg = {
        "message": "If an account exists for that email, password reset instructions have been sent."
    }
    db = get_db()
    email = payload.email.lower()
    user = await db.users.find_one({"email": email})
    if not user:
        return consistent_msg

    token = secrets.token_urlsafe(32)
    await cache_set_json(
        f"pwd_reset:{token}",
        {"user_id": str(user["_id"]), "email": email},
        ttl_seconds=900,
    )

    settings = get_settings()
    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={token}"
    try:
        await asyncio.to_thread(_send_reset_email, email, reset_url)
    except HTTPException:
        # Keep response consistent even if mail delivery fails
        pass

    return consistent_msg


@router.post("/reset-password", dependencies=[Depends(rate_limit(5, 60, scope="ip", fail_closed=True))])
async def reset_password(payload: ResetPasswordRequest):
    cache_key = f"pwd_reset:{payload.token}"
    data = await cache_get_json(cache_key)
    if not data:
        raise HTTPException(
            status_code=400,
            detail="Reset link is invalid or has expired.",
        )

    await get_redis().delete(cache_key)
    db = get_db()
    await db.users.update_one(
        {"_id": ObjectId(data["user_id"])},
        {
            "$set": {"password_hash": hash_password(payload.new_password)},
            "$inc": {"token_version": 1},
        },
    )
    return {"message": "Password updated successfully. You can now sign in."}


@router.get("/me")
async def me(current_user: dict = Depends(get_current_user)):
    return {
        "id": current_user["id"],
        "name": current_user["name"],
        "email": current_user["email"],
        "target_role": current_user.get("target_role", "Software Engineer"),
    }
