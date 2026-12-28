import asyncio
import sys
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
from bson import ObjectId
from fastapi import HTTPException

ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = ROOT / "src" / "backend"
SRC_ROOT = ROOT / "src"
for p in (str(BACKEND_ROOT), str(SRC_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.core.interview_state import (
    VALID_TRANSITIONS,
    InterviewStatus,
    assert_valid_transition,
    can_transition,
)
from app.models.schemas import SubmitAnswerRequest
from app.routers.analytics import get_period_cutoff
from app.routers.dashboard import compute_practice_streak_days
from app.routers.interviews import (
    cancel_interview,
    complete_interview,
    get_interview_report,
    submit_answer,
)


class TestInterviewStateMachine(unittest.TestCase):
    def test_all_valid_and_invalid_transitions(self):
        all_states = list(InterviewStatus)
        for src in all_states:
            allowed = VALID_TRANSITIONS[src]
            for dst in all_states:
                if dst in allowed:
                    self.assertTrue(can_transition(src, dst))
                    assert_valid_transition(src.value, dst)
                else:
                    self.assertFalse(can_transition(src, dst))
                    with self.assertRaises(HTTPException) as ctx:
                        assert_valid_transition(src.value, dst)
                    self.assertEqual(ctx.exception.status_code, 409)


class TestAnswerSubmissionReliability(unittest.IsolatedAsyncioTestCase):
    async def test_idempotent_submission_skips_duplicate_ai_evaluation(self):
        sid = str(ObjectId())
        uid = "user-1"
        existing_answer = {
            "id": "q1",
            "question_index": 0,
            "idempotency_key": "idem-123",
            "score": 88,
        }
        mock_db = MagicMock()
        mock_db.interviews.find_one = AsyncMock(
            return_value={
                "_id": ObjectId(sid),
                "user_id": uid,
                "status": InterviewStatus.IN_PROGRESS.value,
                "questions": [{"id": "q1", "question": "Q1", "topic": "APIs"}],
                "answers": [existing_answer],
            }
        )
        mock_engine = MagicMock()
        mock_engine.evaluate_answer = AsyncMock()

        with (
            patch("app.routers.interviews.get_db", return_value=mock_db),
            patch("app.routers.interviews.cache_get_json", AsyncMock(return_value=None)),
            patch("app.routers.interviews._engine", return_value=mock_engine),
        ):
            res = await submit_answer(
                session_id=sid,
                payload=SubmitAnswerRequest(
                    question_index=0,
                    answer_text="My answer",
                    idempotency_key="idem-123",
                ),
                idempotency_key_header=None,
                current_user={"id": uid},
            )

        self.assertEqual(res["score"], 88)
        mock_engine.evaluate_answer.assert_not_called()

    async def test_cannot_submit_answer_to_completed_session(self):
        sid = str(ObjectId())
        mock_db = MagicMock()
        mock_db.interviews.find_one = AsyncMock(
            return_value={
                "_id": ObjectId(sid),
                "user_id": "user-1",
                "status": InterviewStatus.COMPLETED.value,
                "questions": [{"id": "q1", "question": "Q1", "topic": "APIs"}],
                "answers": [],
            }
        )
        with (
            patch("app.routers.interviews.get_db", return_value=mock_db),
            patch("app.routers.interviews.cache_get_json", AsyncMock(return_value=None)),
        ):
            with self.assertRaises(HTTPException) as ctx:
                await submit_answer(
                    session_id=sid,
                    payload=SubmitAnswerRequest(question_index=0, answer_text="Late answer"),
                    idempotency_key_header=None,
                    current_user={"id": "user-1"},
                )
        self.assertEqual(ctx.exception.status_code, 409)

    async def test_concurrent_submissions_blocked_by_redis_lock(self):
        sid = str(ObjectId())
        uid = "user-1"
        mock_db = MagicMock()
        mock_db.interviews.find_one = AsyncMock(
            return_value={
                "_id": ObjectId(sid),
                "user_id": uid,
                "role": "Backend Developer",
                "category": "Technical",
                "status": InterviewStatus.IN_PROGRESS.value,
                "questions": [{"id": "q1", "question": "Q1", "topic": "APIs"}],
                "answers": [],
            }
        )
        mock_db.interviews.update_one = AsyncMock(return_value=MagicMock(modified_count=1))

        lock_held = False

        async def fake_set(key, val, nx=False, ex=None):
            nonlocal lock_held
            if nx and lock_held:
                return False
            lock_held = True
            return True

        async def fake_delete(key):
            nonlocal lock_held
            lock_held = False

        mock_redis = MagicMock()
        mock_redis.set = AsyncMock(side_effect=fake_set)
        mock_redis.delete = AsyncMock(side_effect=fake_delete)

        async def slow_eval(**_kwargs):
            await asyncio.sleep(0.05)
            return {
                "score": 85,
                "technical": 85,
                "communication": 85,
                "relevance": 85,
                "completeness": 85,
                "ai_evaluation": "Good",
                "improvement_suggestion": "None",
                "suggested_better_answer": "Better",
            }

        mock_engine = MagicMock()
        mock_engine.evaluate_answer = AsyncMock(side_effect=slow_eval)

        with (
            patch("app.routers.interviews.get_db", return_value=mock_db),
            patch("app.routers.interviews.get_redis", return_value=mock_redis),
            patch("app.routers.interviews.cache_get_json", AsyncMock(return_value=None)),
            patch("app.routers.interviews.cache_set_json", AsyncMock()),
            patch("app.routers.interviews.cache_delete_pattern", AsyncMock()),
            patch("app.routers.interviews._engine", return_value=mock_engine),
        ):
            r1, r2 = await asyncio.gather(
                submit_answer(
                    session_id=sid,
                    payload=SubmitAnswerRequest(question_index=0, answer_text="Ans 1"),
                    idempotency_key_header=None,
                    current_user={"id": uid},
                ),
                submit_answer(
                    session_id=sid,
                    payload=SubmitAnswerRequest(question_index=0, answer_text="Ans 1"),
                    idempotency_key_header=None,
                    current_user={"id": uid},
                ),
                return_exceptions=True,
            )

        results = [r1, r2]
        successes = [r for r in results if isinstance(r, dict)]
        conflicts = [r for r in results if isinstance(r, HTTPException) and r.status_code == 409]
        self.assertEqual(len(successes), 1)
        self.assertEqual(len(conflicts), 1)


class TestCompletionAndCacheConsistency(unittest.IsolatedAsyncioTestCase):
    async def test_repeated_completion_returns_409(self):
        sid = str(ObjectId())
        mock_db = MagicMock()
        mock_db.interviews.find_one_and_update = AsyncMock(return_value=None)
        mock_db.interviews.find_one = AsyncMock(
            return_value={
                "_id": ObjectId(sid),
                "user_id": "user-1",
                "status": InterviewStatus.COMPLETED.value,
                "answers": [{"score": 90}],
            }
        )
        with patch("app.routers.interviews.get_db", return_value=mock_db):
            with self.assertRaises(HTTPException) as ctx:
                await complete_interview(sid, current_user={"id": "user-1"})
        self.assertEqual(ctx.exception.status_code, 409)

    async def test_evaluation_failure_recovers_to_failed_not_stuck_in_evaluating(self):
        sid = str(ObjectId())
        uid = "user-1"
        mock_db = MagicMock()
        mock_db.interviews.find_one_and_update = AsyncMock(
            return_value={
                "_id": ObjectId(sid),
                "user_id": uid,
                "role": "Backend Developer",
                "category": "Technical",
                "status": InterviewStatus.EVALUATING.value,
                "answers": [{"score": 80, "duration_seconds": 60}],
            }
        )
        mock_db.interviews.update_one = AsyncMock()
        mock_engine = MagicMock()
        mock_engine.generate_session_summary = AsyncMock(side_effect=RuntimeError("Cohere timeout"))
        mock_invalidate = AsyncMock()

        with (
            patch("app.routers.interviews.get_db", return_value=mock_db),
            patch("app.routers.interviews._engine", return_value=mock_engine),
            patch("app.services.interview_service.cache_delete_pattern", mock_invalidate),
        ):
            with self.assertRaises(HTTPException) as ctx:
                await complete_interview(sid, current_user={"id": uid})

        self.assertEqual(ctx.exception.status_code, 502)
        update_payload = mock_db.interviews.update_one.call_args[0][1]["$set"]
        self.assertEqual(update_payload["status"], InterviewStatus.FAILED.value)
        self.assertGreaterEqual(mock_invalidate.await_count, 4)

    async def test_ownership_violation_on_cancel_returns_404(self):
        sid = str(ObjectId())
        mock_db = MagicMock()
        mock_db.interviews.find_one = AsyncMock(return_value=None)
        with patch("app.routers.interviews.get_db", return_value=mock_db):
            with self.assertRaises(HTTPException) as ctx:
                await cancel_interview(sid, current_user={"id": "intruder"})
        self.assertEqual(ctx.exception.status_code, 404)

    async def test_get_report_does_not_cache_in_progress_session(self):
        sid = str(ObjectId())
        uid = "user-1"
        mock_db = MagicMock()
        mock_db.interviews.find_one = AsyncMock(
            return_value={
                "_id": ObjectId(sid),
                "user_id": uid,
                "status": InterviewStatus.IN_PROGRESS.value,
                "answers": [],
            }
        )
        mock_cache_set = AsyncMock()
        with (
            patch("app.routers.interviews.get_db", return_value=mock_db),
            patch("app.routers.interviews.cache_get_json", AsyncMock(return_value=None)),
            patch("app.routers.interviews.cache_set_json", mock_cache_set),
        ):
            res = await get_interview_report(sid, current_user={"id": uid})
        self.assertEqual(res["status"], InterviewStatus.IN_PROGRESS.value)
        mock_cache_set.assert_not_called()


class TestAnalyticsAndStreaks(unittest.TestCase):
    def test_weekly_and_monthly_date_boundaries(self):
        now = datetime(2026, 12, 28, 12, 0, tzinfo=timezone.utc)
        self.assertEqual(get_period_cutoff("weekly", now), now - timedelta(days=7))
        self.assertEqual(get_period_cutoff("monthly", now), now - timedelta(days=30))

    def test_practice_streak_calculation(self):
        today = date(2026, 12, 28)
        # Practiced today, yesterday, day before -> 3 days
        self.assertEqual(
            compute_practice_streak_days(
                ["2026-12-28", "2026-12-28", "2026-12-27", "2026-12-26", "2026-12-24"],
                today=today,
            ),
            3,
        )
        # Practiced yesterday & day before, not today yet -> 2 days
        self.assertEqual(
            compute_practice_streak_days(["2026-12-27", "2026-12-26"], today=today),
            2,
        )
        # Gap of 2 days -> 0 streak
        self.assertEqual(compute_practice_streak_days(["2026-12-25"], today=today), 0)


if __name__ == "__main__":
    unittest.main()
