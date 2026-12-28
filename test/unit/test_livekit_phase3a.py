import asyncio
from datetime import datetime, timedelta, timezone
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
from bson import ObjectId
from fastapi.testclient import TestClient
from jose import jwt

ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = ROOT / "src" / "backend"
SRC_ROOT = ROOT / "src"
for p in (str(BACKEND_ROOT), str(SRC_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.config import Settings
from app.core.interview_state import InterviewStatus
from app.core.security import get_current_user
from app.routers.livekit import get_livekit_service
from app.services.livekit_service import (
    LiveKitConfigurationError,
    LiveKitService,
    LiveKitServiceError,
)
import main as backend_main


def _dev_livekit_settings(**overrides) -> Settings:
    defaults = {
        "APP_ENV": "development",
        "DEBUG": True,
        "LIVEKIT_URL": "wss://demo-project.livekit.cloud",
        "LIVEKIT_API_KEY": "APIkeyTest123456",
        "LIVEKIT_API_SECRET": "SecretTestKey1234567890abcdef123456",
        "LIVEKIT_TOKEN_TTL_SECONDS": 900,
        "LIVEKIT_MAX_PARTICIPANTS": 4,
    }
    defaults.update(overrides)
    return Settings(**defaults)


class TestLiveKitServiceUnit(unittest.TestCase):
    def test_configuration_validation_rejects_missing_or_placeholder(self):
        svc_missing = LiveKitService(settings=_dev_livekit_settings(LIVEKIT_URL=""))
        with self.assertRaises(LiveKitConfigurationError):
            svc_missing.validate_configuration()

        svc_placeholder = LiveKitService(
            settings=_dev_livekit_settings(LIVEKIT_API_SECRET="changeme")
        )
        with self.assertRaises(LiveKitConfigurationError):
            svc_placeholder.validate_configuration()

        svc_prod_ws = LiveKitService(
            settings=_dev_livekit_settings(
                APP_ENV="production",
                DEBUG=False,
                JWT_SECRET_KEY="a" * 40,
                MONGODB_URI="mongodb+srv://user:pass@cluster.mongodb.net/db",
                REDIS_URL="rediss://default:pass@redis.example.com:6379",
                COHERE_API_KEY="real-cohere-key-for-test",
                CORS_ORIGINS="https://interviewgo.pages.dev",
                LIVEKIT_URL="ws://insecure.livekit.cloud",
            )
        )
        with self.assertRaises(LiveKitConfigurationError):
            svc_prod_ws.validate_configuration()

    def test_room_and_identity_consistency(self):
        session_id = "66f1a2b3c4d5e6f7a8b9c0d1"
        user_id = "user_abc_123"
        self.assertEqual(
            LiveKitService.build_room_name(session_id),
            f"interview-{session_id}",
        )
        self.assertEqual(
            LiveKitService.build_participant_identity(user_id),
            f"candidate-{user_id}",
        )
        with self.assertRaises(ValueError):
            LiveKitService.build_room_name("../bad-room")

    def test_token_generation_and_least_privilege_permissions(self):
        settings = _dev_livekit_settings()
        svc = LiveKitService(settings=settings)
        session_id = "66f1a2b3c4d5e6f7a8b9c0d1"
        result = svc.create_participant_token(
            session_id=session_id,
            user_id="user_42",
            participant_name="Ada Lovelace",
        )
        self.assertEqual(result["url"], "wss://demo-project.livekit.cloud")
        self.assertEqual(result["room_name"], f"interview-{session_id}")
        self.assertEqual(result["identity"], "candidate-user_42")
        self.assertEqual(result["ttl_seconds"], 900)
        self.assertNotIn("SecretTestKey", str(result))

        claims = jwt.decode(
            result["token"],
            settings.LIVEKIT_API_SECRET,
            algorithms=["HS256"],
            options={"verify_aud": False},
        )
        self.assertEqual(claims["sub"], "candidate-user_42")
        self.assertEqual(claims["iss"], settings.LIVEKIT_API_KEY)
        video = claims["video"]
        self.assertTrue(video["roomJoin"])
        self.assertEqual(video["room"], f"interview-{session_id}")
        self.assertTrue(video["canPublish"])
        self.assertTrue(video["canSubscribe"])
        self.assertFalse(video.get("canPublishData", False))
        self.assertFalse(video.get("roomAdmin", False))
        self.assertFalse(video.get("roomCreate", False))


class TestLiveKitRoomLifecycleAsync(unittest.IsolatedAsyncioTestCase):
    async def test_ensure_room_timeout_raises_service_error(self):
        fake_room_client = MagicMock()

        async def slow_create(_req):
            await asyncio.sleep(0.2)

        fake_room_client.create_room = slow_create
        fake_lk_api = MagicMock()
        fake_lk_api.room = fake_room_client
        fake_lk_api.aclose = AsyncMock()

        svc = LiveKitService(
            settings=_dev_livekit_settings(),
            api_client_factory=lambda **_kwargs: fake_lk_api,
        )
        with self.assertRaises(LiveKitServiceError):
            await svc.ensure_room(
                "interview-66f1a2b3c4d5e6f7a8b9c0d1",
                session_id="66f1a2b3c4d5e6f7a8b9c0d1",
                role="Backend Developer",
                timeout_seconds=0.01,
            )
        fake_lk_api.aclose.assert_awaited_once()


class TestLiveKitRouterEndpoints(unittest.TestCase):
    def setUp(self):
        backend_main.app.dependency_overrides.clear()
        self.client = TestClient(backend_main.app)
        self.session_oid = ObjectId()
        self.session_id = str(self.session_oid)

    def tearDown(self):
        backend_main.app.dependency_overrides.clear()

    def _mock_redis_allow(self):
        redis_mock = MagicMock()
        redis_mock.incr = AsyncMock(return_value=1)
        redis_mock.expire = AsyncMock(return_value=True)
        redis_mock.ttl = AsyncMock(return_value=60)
        return redis_mock

    def test_requires_authentication(self):
        with patch("app.core.rate_limit.get_redis", return_value=self._mock_redis_allow()):
            resp = self.client.post(
                "/api/livekit/token",
                json={"session_id": self.session_id},
            )
        self.assertIn(resp.status_code, (401, 403))

    def test_rejects_other_users_interview(self):
        backend_main.app.dependency_overrides[get_current_user] = lambda: {
            "id": "user-attacker",
            "name": "Other User",
        }
        db_mock = MagicMock()
        db_mock.interviews.find_one = AsyncMock(
            return_value={
                "_id": self.session_oid,
                "user_id": "user-owner",
                "status": InterviewStatus.IN_PROGRESS.value,
                "role": "Backend Developer",
            }
        )
        with (
            patch("app.core.rate_limit.get_redis", return_value=self._mock_redis_allow()),
            patch("app.routers.livekit.get_db", return_value=db_mock),
        ):
            resp = self.client.post(
                "/api/livekit/token",
                json={"session_id": self.session_id},
            )
        self.assertEqual(resp.status_code, 403)

    def test_rejects_invalid_interview_states(self):
        backend_main.app.dependency_overrides[get_current_user] = lambda: {
            "id": "user-owner",
            "name": "Owner",
        }
        for bad_state in (
            InterviewStatus.COMPLETED.value,
            InterviewStatus.CANCELLED.value,
            InterviewStatus.EXPIRED.value,
            InterviewStatus.FAILED.value,
            InterviewStatus.EVALUATING.value,
        ):
            db_mock = MagicMock()
            db_mock.interviews.find_one = AsyncMock(
                return_value={
                    "_id": self.session_oid,
                    "user_id": "user-owner",
                    "status": bad_state,
                }
            )
            with (
                patch("app.core.rate_limit.get_redis", return_value=self._mock_redis_allow()),
                patch("app.routers.livekit.get_db", return_value=db_mock),
            ):
                resp = self.client.post(
                    "/api/livekit/token",
                    json={"session_id": self.session_id},
                )
            self.assertEqual(resp.status_code, 409, f"Expected 409 for {bad_state}")

    def test_rejects_expired_session_and_marks_expired(self):
        backend_main.app.dependency_overrides[get_current_user] = lambda: {
            "id": "user-owner",
            "name": "Owner",
        }
        db_mock = MagicMock()
        db_mock.interviews.find_one = AsyncMock(
            return_value={
                "_id": self.session_oid,
                "user_id": "user-owner",
                "status": InterviewStatus.IN_PROGRESS.value,
                "expires_at": datetime.now(timezone.utc) - timedelta(minutes=5),
            }
        )
        db_mock.interviews.find_one_and_update = AsyncMock(return_value={"_id": self.session_oid})
        with (
            patch("app.core.rate_limit.get_redis", return_value=self._mock_redis_allow()),
            patch("app.routers.livekit.get_db", return_value=db_mock),
        ):
            resp = self.client.post(
                "/api/livekit/token",
                json={"session_id": self.session_id},
            )
        self.assertEqual(resp.status_code, 409)
        db_mock.interviews.find_one_and_update.assert_awaited_once()

    def test_issues_token_successfully_with_mocked_livekit(self):
        backend_main.app.dependency_overrides[get_current_user] = lambda: {
            "id": "user-owner",
            "name": "Ada Lovelace",
        }
        fake_lk_api = MagicMock()
        fake_lk_api.room.create_room = AsyncMock(return_value=MagicMock())
        fake_lk_api.aclose = AsyncMock()
        svc = LiveKitService(
            settings=_dev_livekit_settings(),
            api_client_factory=lambda **_kwargs: fake_lk_api,
        )
        backend_main.app.dependency_overrides[get_livekit_service] = lambda: svc

        db_mock = MagicMock()
        db_mock.interviews.find_one = AsyncMock(
            return_value={
                "_id": self.session_oid,
                "user_id": "user-owner",
                "status": InterviewStatus.IN_PROGRESS.value,
                "role": "Backend Developer",
                "expires_at": datetime.now(timezone.utc) + timedelta(minutes=30),
            }
        )
        with (
            patch("app.core.rate_limit.get_redis", return_value=self._mock_redis_allow()),
            patch("app.routers.livekit.get_db", return_value=db_mock),
        ):
            resp = self.client.post(
                "/api/livekit/token",
                json={"session_id": self.session_id},
            )
        self.assertEqual(resp.status_code, 200, resp.text)
        data = resp.json()
        self.assertEqual(data["url"], "wss://demo-project.livekit.cloud")
        self.assertEqual(data["room_name"], f"interview-{self.session_id}")
        self.assertEqual(data["identity"], "candidate-user-owner")
        self.assertTrue(data["token"])

    def test_returns_503_when_livekit_unconfigured(self):
        backend_main.app.dependency_overrides[get_current_user] = lambda: {
            "id": "user-owner",
            "name": "Ada",
        }
        svc = LiveKitService(settings=_dev_livekit_settings(LIVEKIT_URL=""))
        backend_main.app.dependency_overrides[get_livekit_service] = lambda: svc
        db_mock = MagicMock()
        db_mock.interviews.find_one = AsyncMock(
            return_value={
                "_id": self.session_oid,
                "user_id": "user-owner",
                "status": InterviewStatus.CREATED.value,
            }
        )
        with (
            patch("app.core.rate_limit.get_redis", return_value=self._mock_redis_allow()),
            patch("app.routers.livekit.get_db", return_value=db_mock),
        ):
            resp = self.client.post(
                "/api/livekit/token",
                json={"session_id": self.session_id},
            )
        self.assertEqual(resp.status_code, 503)

    def test_rate_limiter_fails_closed_on_redis_error(self):
        backend_main.app.dependency_overrides[get_current_user] = lambda: {
            "id": "user-owner",
            "name": "Ada",
        }
        redis_mock = MagicMock()
        redis_mock.incr = AsyncMock(side_effect=RuntimeError("Redis down"))
        with patch("app.core.rate_limit.get_redis", return_value=redis_mock):
            resp = self.client.post(
                "/api/livekit/token",
                json={"session_id": self.session_id},
            )
        self.assertEqual(resp.status_code, 503)

    def test_rate_limiter_returns_429_when_exceeded(self):
        backend_main.app.dependency_overrides[get_current_user] = lambda: {
            "id": "user-owner",
            "name": "Ada",
        }
        redis_mock = MagicMock()
        redis_mock.incr = AsyncMock(return_value=99)
        redis_mock.ttl = AsyncMock(return_value=42)
        with patch("app.core.rate_limit.get_redis", return_value=redis_mock):
            resp = self.client.post(
                "/api/livekit/token",
                json={"session_id": self.session_id},
            )
        self.assertEqual(resp.status_code, 429)
        self.assertEqual(resp.headers.get("retry-after"), "42")
