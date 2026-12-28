from datetime import datetime, timezone
import logging
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.interview_state import InterviewStatus, normalize_status
from app.core.rate_limit import rate_limit
from app.core.security import get_current_user
from app.db.mongo import get_db
from app.models.schemas import LiveKitTokenRequest, LiveKitTokenResponse
from app.repositories.interview_repository import InterviewRepository
from app.services.livekit_service import (
    LiveKitConfigurationError,
    LiveKitService,
    LiveKitServiceError,
)

logger = logging.getLogger("interviewai.livekit")
router = APIRouter(prefix="/api/livekit", tags=["LiveKit"])

_PERMITTED_LIVEKIT_STATES = {
    InterviewStatus.CREATED,
    InterviewStatus.IN_PROGRESS,
}


def get_livekit_service() -> LiveKitService:
    return LiveKitService()


@router.post(
    "/token",
    response_model=LiveKitTokenResponse,
    dependencies=[Depends(rate_limit(15, 60, scope="ip_and_user", fail_closed=True))],
)
async def issue_livekit_token(
    payload: LiveKitTokenRequest,
    current_user: dict = Depends(get_current_user),
    livekit_service: LiveKitService = Depends(get_livekit_service),
):
    try:
        oid = ObjectId(payload.session_id)
    except InvalidId as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid session ID format.",
        ) from exc

    db = get_db()
    repo = InterviewRepository(db)
    session = await repo.collection.find_one({"_id": oid})
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview session not found.",
        )

    if session.get("user_id") != current_user["id"]:
        logger.warning(
            "Unauthorized LiveKit token request session_id=%s user_id=%s",
            payload.session_id,
            current_user["id"],
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this interview session.",
        )

    current_status = normalize_status(session.get("status"))
    if current_status not in _PERMITTED_LIVEKIT_STATES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Real-time audio is unavailable for {current_status.value.lower()} interviews.",
        )

    expires_at = session.get("expires_at")
    if isinstance(expires_at, datetime):
        exp_utc = (
            expires_at.replace(tzinfo=timezone.utc)
            if expires_at.tzinfo is None
            else expires_at.astimezone(timezone.utc)
        )
        if exp_utc <= datetime.now(timezone.utc):
            await repo.collection.find_one_and_update(
                {
                    "_id": oid,
                    "user_id": current_user["id"],
                    "status": session.get("status"),
                },
                {
                    "$set": {
                        "status": InterviewStatus.EXPIRED.value,
                        "expired_at": datetime.now(timezone.utc),
                    }
                },
            )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This interview session has expired.",
            )

    try:
        room_name = livekit_service.build_room_name(payload.session_id)
        await livekit_service.ensure_room(
            room_name,
            session_id=payload.session_id,
            role=str(session.get("role") or ""),
        )
        token_payload = livekit_service.create_participant_token(
            session_id=payload.session_id,
            user_id=current_user["id"],
            participant_name=str(current_user.get("name") or "Candidate"),
        )
    except LiveKitConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except LiveKitServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    logger.info(
        "Issued LiveKit participant token room=%s user_id=%s",
        token_payload["room_name"],
        current_user["id"],
    )
    return LiveKitTokenResponse(**token_payload)
