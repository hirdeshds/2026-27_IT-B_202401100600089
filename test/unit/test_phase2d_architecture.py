import logging
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
from bson import ObjectId
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = ROOT / "src" / "backend"
SRC_ROOT = ROOT / "src"
for p in (str(BACKEND_ROOT), str(SRC_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.core.logging import RequestContextFilter, request_id_ctx
from app.repositories.interview_repository import InterviewRepository
from app.services.interview_service import list_user_interviews
from app.services.maintenance_service import run_maintenance_sweep
import main as backend_main


class TestPrivacySafeLoggingAndCorrelation(unittest.TestCase):
    def test_redacts_secrets_and_injects_request_id(self):
        token = request_id_ctx.set("req-abc-123")
        try:
            flt = RequestContextFilter()
            rec = logging.LogRecord(
                name="test",
                level=logging.INFO,
                pathname=__file__,
                lineno=1,
                msg="auth failed password=MySecret123 token=jwt.abc.xyz cohere_api_key=sk-12345",
                args=(),
                exc_info=None,
            )
            flt.filter(rec)
            self.assertEqual(rec.request_id, "req-abc-123")
            self.assertNotIn("MySecret123", rec.msg)
            self.assertNotIn("jwt.abc.xyz", rec.msg)
            self.assertNotIn("sk-12345", rec.msg)
            self.assertIn("[REDACTED]", rec.msg)
        finally:
            request_id_ctx.reset(token)


class TestRepositoryServiceAndMaintenance(unittest.IsolatedAsyncioTestCase):
    async def test_list_user_interviews_paginates_cleanly(self):
        oid = ObjectId()
        mock_repo = MagicMock(spec=InterviewRepository)
        mock_repo.list_paginated = AsyncMock(
            return_value=(
                1,
                [
                    {
                        "_id": oid,
                        "title": "System Design",
                        "category": "Technical",
                        "role": "Backend Developer",
                        "date_label": "Dec 28, 2026",
                        "duration": "25 min",
                        "score": 89,
                        "status": "COMPLETED",
                    }
                ],
            )
        )
        res = await list_user_interviews(mock_repo, "user-1", page=1, page_size=10)
        self.assertEqual(res["total"], 1)
        self.assertEqual(res["items"][0]["id"], str(oid))
        self.assertEqual(res["items"][0]["score"], 89)

    async def test_maintenance_sweep_expires_recovers_and_purges(self):
        uid = ObjectId()
        mock_db = MagicMock()
        mock_db.interviews.update_many = AsyncMock(
            side_effect=[
                MagicMock(modified_count=2),  # expire_stale_sessions
                MagicMock(modified_count=1),  # recover_stuck_evaluations
            ]
        )
        cursor = MagicMock()
        cursor.to_list = AsyncMock(return_value=[{"_id": uid}])
        mock_db.users.find = MagicMock(return_value=cursor)
        mock_db.interviews.delete_many = AsyncMock()
        mock_db.resumes.delete_many = AsyncMock()
        mock_db.users.delete_one = AsyncMock(return_value=MagicMock(deleted_count=1))

        with (
            patch("app.services.maintenance_service.get_db", return_value=mock_db),
            patch("app.services.maintenance_service.cache_delete_pattern", AsyncMock()),
        ):
            summary = await run_maintenance_sweep()

        self.assertEqual(summary["expired_sessions"], 2)
        self.assertEqual(summary["recovered_evals"], 1)
        self.assertEqual(summary["purged_accounts"], 1)


class TestHealthAndMiddleware(unittest.TestCase):
    def test_liveness_and_readiness_include_request_id_header(self):
        mock_db = MagicMock()
        mock_db.command = AsyncMock(return_value={"ok": 1})
        mock_redis = MagicMock()
        mock_redis.ping = AsyncMock(return_value=True)

        client = TestClient(backend_main.app, raise_server_exceptions=False)
        live = client.get("/health/live", headers={"X-Request-ID": "trace-001"})
        self.assertEqual(live.status_code, 200)
        self.assertEqual(live.headers.get("X-Request-ID"), "trace-001")
        self.assertEqual(live.json(), {"status": "alive"})

        with (
            patch("main.get_db", return_value=mock_db),
            patch("main.get_redis", return_value=mock_redis),
        ):
            ready = client.get("/health/ready")
            self.assertEqual(ready.status_code, 200)
            self.assertEqual(ready.json()["status"], "ready")


if __name__ == "__main__":
    unittest.main()
