import asyncio
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
from bson import ObjectId
from fastapi import HTTPException
from jose import jwt

ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = ROOT / "src" / "backend"
SRC_ROOT = ROOT / "src"
for p in (str(BACKEND_ROOT), str(SRC_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.config import Settings
from app.core.rate_limit import rate_limit
from app.core.security import create_access_token, verify_user_from_token
from app.routers.auth import ResetPasswordRequest, forgot_password, reset_password
from app.routers.resume import MAX_JOB_DESCRIPTION_CHARS, MAX_UPLOAD_BYTES, _read_bounded_upload, analyze_resume
from app.routers.webrtc import _authenticate_websocket, _verify_session_ownership
from app.models.schemas import ForgotPasswordRequest
from ai_engine.resume_parser import validate_resume_signature


class TestProductionConfigSecurity(unittest.TestCase):
    def test_rejects_placeholder_secret_and_debug_in_production(self):
        with self.assertRaises(ValueError) as ctx:
            Settings(
                _env_file=None,
                APP_ENV="production",
                DEBUG=True,
                JWT_SECRET_KEY="change-this-to-a-long-random-secret-key",
                MONGODB_URI="mongodb+srv://u:p@cluster.mongodb.net/",
                REDIS_URL="rediss://default:p@upstash.io:6379",
                COHERE_API_KEY="real-cohere-key",
                CORS_ORIGINS="https://interviewgo.pages.dev",
            )
        msg = str(ctx.exception)
        self.assertIn("DEBUG must be false", msg)
        self.assertIn("JWT_SECRET_KEY", msg)

    def test_rejects_wildcard_cors_and_missing_cohere_in_production(self):
        with self.assertRaises(ValueError) as ctx:
            Settings(
                _env_file=None,
                APP_ENV="production",
                DEBUG=False,
                JWT_SECRET_KEY="A" * 48,
                MONGODB_URI="mongodb+srv://u:p@cluster.mongodb.net/",
                REDIS_URL="rediss://default:p@upstash.io:6379",
                COHERE_API_KEY="",
                CORS_ORIGINS="*",
            )
        msg = str(ctx.exception)
        self.assertIn("COHERE_API_KEY", msg)
        self.assertIn("CORS_ORIGINS", msg)


class TestWebSocketSecurity(unittest.IsolatedAsyncioTestCase):
    async def test_websocket_auth_timeout_returns_none(self):
        ws = MagicMock()
        ws.headers = {}
        ws.receive_text = AsyncMock(side_effect=asyncio.TimeoutError())
        user = await _authenticate_websocket(ws)
        self.assertIsNone(user)

    async def test_websocket_session_ownership_enforced(self):
        oid = ObjectId()
        mock_db = MagicMock()
        mock_db.interviews.find_one = AsyncMock(return_value=None)
        with patch("app.routers.webrtc.get_db", return_value=mock_db):
            allowed = await _verify_session_ownership(str(oid), "other-user-id")
            self.assertFalse(allowed)

        mock_db.interviews.find_one = AsyncMock(return_value={"_id": oid})
        with patch("app.routers.webrtc.get_db", return_value=mock_db):
            allowed = await _verify_session_ownership(str(oid), "owner-user-id")
            self.assertTrue(allowed)

    async def test_websocket_invalid_session_id_rejected(self):
        allowed = await _verify_session_ownership("not-an-object-id", "user-1")
        self.assertFalse(allowed)


class TestRateLimitingSecurity(unittest.IsolatedAsyncioTestCase):
    async def test_redis_failure_fails_closed_with_503_and_retry_after(self):
        req = MagicMock()
        req.client.host = "1.2.3.4"
        req.url.path = "/api/auth/login"
        req.headers = {}
        limiter = rate_limit(5, 60, scope="ip", fail_closed=True)
        with patch("app.core.rate_limit.get_redis", side_effect=ConnectionError("redis down")):
            with self.assertRaises(HTTPException) as ctx:
                await limiter(req)
        self.assertEqual(ctx.exception.status_code, 503)
        self.assertEqual(ctx.exception.headers.get("Retry-After"), "30")

    async def test_rate_limit_exceeded_returns_429_with_retry_after(self):
        req = MagicMock()
        req.client.host = "1.2.3.4"
        req.url.path = "/api/auth/login"
        req.headers = {}
        mock_redis = MagicMock()
        mock_redis.incr = AsyncMock(return_value=6)
        mock_redis.ttl = AsyncMock(return_value=42)
        limiter = rate_limit(5, 60, scope="ip", fail_closed=True)
        with patch("app.core.rate_limit.get_redis", return_value=mock_redis):
            with self.assertRaises(HTTPException) as ctx:
                await limiter(req)
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertEqual(ctx.exception.headers.get("Retry-After"), "42")


class TestResumeInputSecurity(unittest.IsolatedAsyncioTestCase):
    def test_rejects_invalid_signature_and_extension(self):
        with self.assertRaises(ValueError):
            validate_resume_signature(b"MZ\x90\x00", "malware.pdf")
        with self.assertRaises(ValueError):
            validate_resume_signature(b"plain text", "resume.txt")
        self.assertEqual(validate_resume_signature(b"%PDF-1.7 ...", "cv.pdf"), ".pdf")
        self.assertEqual(validate_resume_signature(b"PK\x03\x04...", "cv.docx"), ".docx")

    async def test_rejects_oversized_upload_stream(self):
        big_chunk = b"a" * (MAX_UPLOAD_BYTES + 1)
        upload = MagicMock()
        upload.read = AsyncMock(side_effect=[big_chunk, b""])
        with self.assertRaises(HTTPException) as ctx:
            await _read_bounded_upload(upload, max_bytes=MAX_UPLOAD_BYTES)
        self.assertEqual(ctx.exception.status_code, 413)

    async def test_rejects_oversized_job_description(self):
        with self.assertRaises(HTTPException) as ctx:
            await analyze_resume(
                target_role="Backend Developer",
                job_description="x" * (MAX_JOB_DESCRIPTION_CHARS + 1),
                resume_text_fallback="Experienced Python developer",
                file=None,
                current_user={"id": "u1"},
            )
        self.assertEqual(ctx.exception.status_code, 400)


class TestAuthLifecycleSecurity(unittest.IsolatedAsyncioTestCase):
    async def test_expired_and_revoked_tokens_rejected(self):
        uid = str(ObjectId())
        settings = Settings(_env_file=None, JWT_SECRET_KEY="S" * 40)
        with patch("app.core.security.get_settings", return_value=settings):
            # Expired token
            expired_token = jwt.encode(
                {
                    "sub": uid,
                    "tv": 0,
                    "exp": datetime.now(timezone.utc) - timedelta(minutes=5),
                },
                settings.JWT_SECRET_KEY,
                algorithm=settings.JWT_ALGORITHM,
            )
            with self.assertRaises(HTTPException) as exp_ctx:
                await verify_user_from_token(expired_token)
            self.assertEqual(exp_ctx.exception.status_code, 401)

            # Revoked token (token_version mismatch after password reset)
            valid_old_token = create_access_token(uid, token_version=0)
            mock_db = MagicMock()
            mock_db.users.find_one = AsyncMock(
                return_value={"_id": ObjectId(uid), "token_version": 1}
            )
            with patch("app.core.security.get_db", return_value=mock_db):
                with self.assertRaises(HTTPException) as rev_ctx:
                    await verify_user_from_token(valid_old_token)
                self.assertEqual(rev_ctx.exception.status_code, 401)

    async def test_password_reset_increments_token_version_and_deletes_reset_token(self):
        uid = str(ObjectId())
        mock_db = MagicMock()
        mock_db.users.update_one = AsyncMock()
        mock_redis = MagicMock()
        mock_redis.delete = AsyncMock()

        with (
            patch("app.routers.auth.cache_get_json", AsyncMock(return_value={"user_id": uid})),
            patch("app.routers.auth.get_db", return_value=mock_db),
            patch("app.routers.auth.get_redis", return_value=mock_redis),
        ):
            res = await reset_password(
                ResetPasswordRequest(token="t" * 24, new_password="NewStrongPassword123")
            )
        self.assertIn("Password updated", res["message"])
        mock_redis.delete.assert_awaited_once()
        update_call = mock_db.users.update_one.call_args[0][1]
        self.assertEqual(update_call["$inc"]["token_version"], 1)

    async def test_forgot_password_response_consistent_for_missing_user(self):
        mock_db = MagicMock()
        mock_db.users.find_one = AsyncMock(return_value=None)
        with patch("app.routers.auth.get_db", return_value=mock_db):
            res = await forgot_password(ForgotPasswordRequest(email="nobody@example.com"))
        self.assertEqual(
            res["message"],
            "If an account exists for that email, password reset instructions have been sent.",
        )


if __name__ == "__main__":
    unittest.main()
