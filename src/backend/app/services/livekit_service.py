from datetime import datetime, timedelta, timezone
import asyncio
import json
import logging
import re
from typing import Any, Callable

from livekit import api as livekit_api

from app.config import KNOWN_PLACEHOLDER_SECRETS, Settings, get_settings

logger = logging.getLogger("interviewai.livekit")

_SAFE_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{4,64}$")
_PLACEHOLDER_KEYS = KNOWN_PLACEHOLDER_SECRETS | {
    "your-livekit-api-key",
    "your-livekit-api-secret",
    "devkey",
}


class LiveKitConfigurationError(Exception):
    """Raised when LiveKit Cloud credentials are missing or invalid."""


class LiveKitServiceError(Exception):
    """Raised when LiveKit Cloud room creation or token generation fails."""


class LiveKitService:
    """Service layer for LiveKit Cloud room lifecycle and least-privilege token generation."""

    def __init__(
        self,
        settings: Settings | None = None,
        api_client_factory: Callable[..., Any] | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self._api_client_factory = api_client_factory or livekit_api.LiveKitAPI

    def validate_configuration(self) -> tuple[str, str, str]:
        url = (self.settings.LIVEKIT_URL or "").strip()
        api_key = (self.settings.LIVEKIT_API_KEY or "").strip()
        api_secret = (self.settings.LIVEKIT_API_SECRET or "").strip()

        if not url or not api_key or not api_secret:
            raise LiveKitConfigurationError("Real-time audio room is not configured.")

        if api_key.lower() in _PLACEHOLDER_KEYS or api_secret.lower() in _PLACEHOLDER_KEYS:
            raise LiveKitConfigurationError("Real-time audio room is not configured.")

        env = (self.settings.APP_ENV or "development").strip().lower()
        if env in {"production", "prod"}:
            if not url.startswith("wss://"):
                raise LiveKitConfigurationError(
                    "LIVEKIT_URL must use wss:// in production."
                )
        elif not (url.startswith("wss://") or url.startswith("ws://")):
            raise LiveKitConfigurationError(
                "LIVEKIT_URL must start with wss:// or ws://."
            )

        return url, api_key, api_secret

    @staticmethod
    def build_room_name(session_id: str) -> str:
        clean = (session_id or "").strip()
        if not _SAFE_ID_PATTERN.match(clean) or len(clean) < 8:
            raise ValueError("Invalid interview session identifier.")
        return f"interview-{clean}"

    @staticmethod
    def build_participant_identity(user_id: str) -> str:
        clean = (user_id or "").strip()
        if not _SAFE_ID_PATTERN.match(clean):
            raise ValueError("Invalid participant identifier.")
        return f"candidate-{clean}"

    async def ensure_room(
        self,
        room_name: str,
        *,
        session_id: str,
        role: str = "",
        timeout_seconds: float = 5.0,
    ) -> None:
        url, api_key, api_secret = self.validate_configuration()
        safe_metadata = json.dumps(
            {
                "session_id": session_id,
                "role": (role or "")[:80],
            }
        )

        lk_api = self._api_client_factory(
            url=url,
            api_key=api_key,
            api_secret=api_secret,
        )
        try:
            req = livekit_api.CreateRoomRequest(
                name=room_name,
                empty_timeout=300,
                max_participants=max(2, min(int(self.settings.LIVEKIT_MAX_PARTICIPANTS), 10)),
                metadata=safe_metadata,
            )
            await asyncio.wait_for(lk_api.room.create_room(req), timeout=timeout_seconds)
        except asyncio.TimeoutError as exc:
            logger.warning("LiveKit room creation timed out room=%s", room_name)
            raise LiveKitServiceError(
                "Real-time audio service timed out. Please try again."
            ) from exc
        except LiveKitConfigurationError:
            raise
        except Exception as exc:
            logger.warning(
                "LiveKit room creation failed room=%s error_type=%s",
                room_name,
                type(exc).__name__,
            )
            raise LiveKitServiceError(
                "Unable to initialize the real-time audio room. Please try again."
            ) from exc
        finally:
            aclose = getattr(lk_api, "aclose", None)
            if callable(aclose):
                try:
                    await aclose()
                except Exception:
                    pass

    def create_participant_token(
        self,
        *,
        session_id: str,
        user_id: str,
        participant_name: str,
    ) -> dict[str, Any]:
        url, api_key, api_secret = self.validate_configuration()
        room_name = self.build_room_name(session_id)
        identity = self.build_participant_identity(user_id)

        ttl_seconds = max(60, min(int(self.settings.LIVEKIT_TOKEN_TTL_SECONDS), 3600))
        safe_name = (participant_name or "Candidate").strip()[:64] or "Candidate"

        grants_kwargs: dict[str, Any] = {
            "room_join": True,
            "room": room_name,
            "can_publish": True,
            "can_subscribe": True,
            "can_publish_data": False,
            "room_admin": False,
            "room_create": False,
        }
        # Restrict publish sources to microphone only when supported by the SDK
        if hasattr(livekit_api.VideoGrants, "model_fields") and "can_publish_sources" in livekit_api.VideoGrants.model_fields:
            grants_kwargs["can_publish_sources"] = ["microphone"]

        try:
            grants = livekit_api.VideoGrants(**grants_kwargs)
            token = (
                livekit_api.AccessToken(api_key, api_secret)
                .with_identity(identity)
                .with_name(safe_name)
                .with_ttl(timedelta(seconds=ttl_seconds))
                .with_grants(grants)
                .to_jwt()
            )
        except Exception as exc:
            logger.warning(
                "LiveKit token generation failed room=%s error_type=%s",
                room_name,
                type(exc).__name__,
            )
            raise LiveKitServiceError(
                "Unable to issue real-time audio credentials. Please try again."
            ) from exc

        expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
        return {
            "url": url,
            "token": token,
            "room_name": room_name,
            "identity": identity,
            "expires_at": expires_at.isoformat(),
            "ttl_seconds": ttl_seconds,
        }
