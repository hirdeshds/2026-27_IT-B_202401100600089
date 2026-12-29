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

from app.core.interview_state import InterviewStatus
from app.core.security import get_current_user
import main as backend_main


class TestAdaptiveFollowupQuestions(unittest.TestCase):
    def setUp(self):
        backend_main.app.dependency_overrides.clear()
        self.client = TestClient(backend_main.app)
        self.oid = ObjectId()
        self.session_id = str(self.oid)

    def tearDown(self):
        backend_main.app.dependency_overrides.clear()

    def _mock_redis(self):
        r = MagicMock()
        r.incr = AsyncMock(return_value=1)
        r.expire = AsyncMock(return_value=True)
        r.ttl = AsyncMock(return_value=60)
        r.get = AsyncMock(return_value=None)
        r.set = AsyncMock(return_value=True)
        r.delete = AsyncMock(return_value=1)
        r.scan_iter = MagicMock(return_value=self._empty_async_iter())
        return r

    async def _empty_async_iter(self):
        if False:
            yield b""

    def test_submit_answer_generates_and_persists_adaptive_next_question(self):
        backend_main.app.dependency_overrides[get_current_user] = lambda: {
            "id": "owner-1",
            "name": "Ada",
        }
        db = MagicMock()
        db.interviews.find_one = AsyncMock(
            return_value={
                "_id": self.oid,
                "user_id": "owner-1",
                "status": InterviewStatus.IN_PROGRESS.value,
                "role": "Backend Developer",
                "category": "Technical",
                "experience_level": "Intermediate",
                "difficulty": "Medium",
                "questions": [
                    {"id": "q1", "question": "What is a stack?", "topic": "Data Structures"},
                    {"id": "q2", "question": "Placeholder Q2", "topic": "Databases"},
                ],
                "answers": [],
            }
        )
        db.interviews.update_one = AsyncMock(return_value=MagicMock(modified_count=1))

        fake_engine = MagicMock()
        fake_engine.evaluate_answer = AsyncMock(
            return_value={
                "score": 85,
                "technical": 88,
                "communication": 82,
                "relevance": 85,
                "completeness": 84,
                "ai_evaluation": "Clear explanation of LIFO.",
                "improvement_suggestion": "Mention thread safety.",
                "suggested_better_answer": "A stack is LIFO...",
            }
        )
        fake_engine.generate_followup_question = AsyncMock(
            return_value={
                "question": "How would you implement a thread-safe stack under high concurrency?",
                "topic": "Concurrency",
                "next_question_reason": "Candidate explained LIFO well; probing thread safety.",
                "difficulty_adjustment": "increase",
                "missing_concepts": ["lock-free CAS"],
                "strengths": ["Clear LIFO explanation"],
                "weaknesses": ["Omitted concurrency"],
            }
        )
        fake_engine.last_telemetry = None

        redis_mock = self._mock_redis()
        with (
            patch("app.core.rate_limit.get_redis", return_value=redis_mock),
            patch("app.routers.interviews.get_redis", return_value=redis_mock),
            patch("app.db.redis_client.get_redis", return_value=redis_mock),
            patch("app.routers.interviews.get_db", return_value=db),
            patch("app.routers.interviews._engine", return_value=fake_engine),
        ):
            resp = self.client.post(
                f"/api/interviews/{self.session_id}/answer",
                json={
                    "question_index": 0,
                    "answer_text": "A stack uses LIFO order for push and pop operations.",
                    "duration_seconds": 30.0,
                },
            )

        self.assertEqual(resp.status_code, 200, resp.text)
        data = resp.json()
        self.assertEqual(
            data["next_question"]["question"],
            "How would you implement a thread-safe stack under high concurrency?",
        )
        self.assertEqual(data["next_question"]["topic"], "Concurrency")

        # Verify MongoDB $set updated questions.1
        call_args = db.interviews.update_one.call_args[0][1]
        self.assertEqual(
            call_args["$set"]["questions.1"]["question"],
            "How would you implement a thread-safe stack under high concurrency?",
        )
        self.assertEqual(call_args["$set"]["difficulty"], "Hard")
        self.assertEqual(data["difficulty_adjustment"], "increase")
