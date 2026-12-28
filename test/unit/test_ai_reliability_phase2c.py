import asyncio
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

ROOT = Path(__file__).resolve().parents[2]
SRC_ROOT = ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from ai_engine.cohere_client import AIReliabilityError, CohereInterviewEngine
from ai_engine.json_recovery import (
    AIOutputValidationError,
    parse_and_recover_json,
    validate_model_output,
)
from ai_engine.schemas import AnswerEvaluationOutput, ResumeAnalysisOutput
from ai_engine.scoring import calibrate_evaluation_scores, compute_weighted_answer_score


class TestPydanticAISchemasAndRecovery(unittest.TestCase):
    def test_schema_clamps_out_of_range_scores(self):
        out = AnswerEvaluationOutput(
            score=140,
            technical=105,
            communication=-12,
            relevance=82.6,
            completeness=90,
            ai_evaluation="Solid",
        )
        self.assertEqual(out.score, 100)
        self.assertEqual(out.technical, 100)
        self.assertEqual(out.communication, 0)
        self.assertEqual(out.relevance, 83)

    def test_recovers_json_from_fences_prose_and_trailing_commas(self):
        raw = (
            "Here is the evaluation you requested:\n"
            "```json\n"
            '{"ats_score": 84, "skills_match_percent": 79, '
            '"identified_skills": ["Python", "Redis",], '
            '"missing_skills": ["Kubernetes"], '
            '"skill_gap_rows": [{"skill": "Redis", "required": 85, "current": 80, "status": "Strong"}],}\n'
            "```\nHope this helps!"
        )
        parsed = validate_model_output(raw, ResumeAnalysisOutput)
        self.assertEqual(parsed.ats_score, 84)
        self.assertEqual(parsed.identified_skills, ["Python", "Redis"])
        self.assertEqual(parsed.skill_gap_rows[0].status, "Strong")

    def test_unrecoverable_json_raises_validation_error(self):
        with self.assertRaises(AIOutputValidationError):
            parse_and_recover_json("This is plain text without any JSON.")


class TestTechnicalAndBehavioralScoringEngine(unittest.TestCase):
    def test_technical_vs_behavioral_weights(self):
        subs = {"technical": 90, "communication": 60, "relevance": 80, "completeness": 80}
        tech_score = compute_weighted_answer_score("Technical", subs)
        beh_score = compute_weighted_answer_score("HR / Behavioral", subs)
        # Technical weights technical=0.45 -> higher; Behavioral weights communication=0.40 -> lower
        self.assertGreater(tech_score, beh_score)

    def test_delivery_calibration_adjusts_score_within_bounds(self):
        base = {"technical": 80, "communication": 80, "relevance": 80, "completeness": 80, "score": 50}
        good = calibrate_evaluation_scores("Mixed", base, speaking_speed_wpm=140, filler_word_count=1)
        poor = calibrate_evaluation_scores("Mixed", base, speaking_speed_wpm=210, filler_word_count=12)
        self.assertEqual(good["score"], 82)
        self.assertEqual(poor["score"], 74)


class TestCohereTimeoutRetryAndTelemetry(unittest.IsolatedAsyncioTestCase):
    async def test_retries_transient_timeout_and_records_telemetry(self):
        msg = MagicMock()
        msg.content = (
            '{"score": 88, "technical": 90, "communication": 84, '
            '"relevance": 88, "completeness": 86, "ai_evaluation": "Clear", '
            '"improvement_suggestion": "Add metrics", "suggested_better_answer": "Model"}'
        )
        msg.usage_metadata = {"input_tokens": 120, "output_tokens": 45, "total_tokens": 165}

        with patch("ai_engine.cohere_client.ChatCohere") as mock_chat_cls:
            mock_llm = MagicMock()
            mock_chat_cls.return_value = mock_llm
            engine = CohereInterviewEngine(
                api_key="test-key",
                timeout_seconds=1.0,
                max_retries=2,
                base_backoff_seconds=0.01,
            )

        calls = 0

        async def fake_ainvoke(_vars):
            nonlocal calls
            calls += 1
            if calls == 1:
                raise asyncio.TimeoutError("simulated timeout")
            return msg

        mock_chain = MagicMock()
        mock_chain.ainvoke = AsyncMock(side_effect=fake_ainvoke)

        with patch("ai_engine.cohere_client.ChatPromptTemplate") as mock_prompt_cls:
            mock_prompt = MagicMock()
            mock_prompt.__or__ = MagicMock(return_value=mock_chain)
            mock_prompt_cls.from_messages.return_value = mock_prompt

            res = await engine.evaluate_answer(
                role="Backend Developer",
                category="Technical",
                question="Explain rate limiting",
                topic="Distributed Systems",
                answer="Use Redis sliding window.",
            )

        self.assertEqual(calls, 2)
        self.assertEqual(res["score"], 88)
        self.assertIsNotNone(engine.last_telemetry)
        self.assertEqual(engine.last_telemetry.attempts, 2)
        self.assertEqual(engine.last_telemetry.input_tokens, 120)
        self.assertEqual(engine.last_telemetry.output_tokens, 45)
        self.assertGreaterEqual(engine.last_telemetry.latency_ms, 0.0)

    async def test_exhausted_retries_raises_ai_reliability_error(self):
        with patch("ai_engine.cohere_client.ChatCohere"):
            engine = CohereInterviewEngine(
                api_key="test-key",
                timeout_seconds=0.05,
                max_retries=1,
                base_backoff_seconds=0.01,
            )

        mock_chain = MagicMock()
        mock_chain.ainvoke = AsyncMock(side_effect=asyncio.TimeoutError("persistent timeout"))

        with patch("ai_engine.cohere_client.ChatPromptTemplate") as mock_prompt_cls:
            mock_prompt = MagicMock()
            mock_prompt.__or__ = MagicMock(return_value=mock_chain)
            mock_prompt_cls.from_messages.return_value = mock_prompt

            with self.assertRaises(AIReliabilityError):
                await engine.evaluate_answer(
                    role="Backend Developer",
                    category="Technical",
                    question="Q",
                    topic="T",
                    answer="A",
                )


if __name__ == "__main__":
    unittest.main()
