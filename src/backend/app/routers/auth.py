from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.db.mongo import get_db
from app.models.schemas import (
    AuthResponse,
    ForgotPasswordRequest,
    LoginRequest,
    SignUpRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def signup(payload: SignUpRequest):
    db = get_db()
    existing = await db.users.find_one({"email": payload.email.lower()})
    if existing:
        raise HTTPException(status_code=409, detail="Email is already registered.")

    doc = {
        "name": payload.name.strip(),
        "email": payload.email.lower(),
        "password_hash": hash_password(payload.password),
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
    token = create_access_token(user_id)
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


@router.post("/login", response_model=AuthResponse)
async def login(payload: LoginRequest):
    db = get_db()
    user = await db.users.find_one({"email": payload.email.lower()})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    user_id = str(user["_id"])
    token = create_access_token(user_id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "name": user["name"],
            "email": user["email"],
            "target_role": user.get("target_role", "Software Engineer"),
        },
    }


@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest):
    return {
        "message": f"If an account exists for {payload.email}, password reset instructions have been queued."
    }


@router.get("/me")
async def me(current_user: dict = Depends(get_current_user)):
    return {
        "id": current_user["id"],
        "name": current_user["name"],
        "email": current_user["email"],
        "target_role": current_user.get("target_role", "Software Engineer"),
    }
