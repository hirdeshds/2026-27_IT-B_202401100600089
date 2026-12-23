from bson import ObjectId
from fastapi import APIRouter, Depends
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.models.schemas import SettingsUpdateRequest

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("")
async def get_settings_endpoint(current_user: dict = Depends(get_current_user)):
    return {
        "name": current_user["name"],
        "email": current_user["email"],
        "target_role": current_user.get("target_role", "Software Engineer"),
        **(current_user.get("settings") or {}),
    }


@router.put("")
async def update_settings_endpoint(
    payload: SettingsUpdateRequest,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    updates: dict = {}
    if payload.name is not None:
        updates["name"] = payload.name.strip()
    if payload.target_role is not None:
        updates["target_role"] = payload.target_role

    setting_keys = [
        "ai_pace",
        "email_notifications",
        "weekly_digest",
        "retain_audio",
        "theme",
    ]
    for key in setting_keys:
        val = getattr(payload, key)
        if val is not None:
            updates[f"settings.{key}"] = val

    if updates:
        await db.users.update_one(
            {"_id": ObjectId(current_user["id"])}, {"$set": updates}
        )

    updated = await db.users.find_one({"_id": ObjectId(current_user["id"])})
    return {
        "name": updated["name"],
        "email": updated["email"],
        "target_role": updated.get("target_role", "Software Engineer"),
        **(updated.get("settings") or {}),
    }
