import sys
import unittest
from pathlib import Path

SRC_ROOT = Path(__file__).resolve().parents[2] / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from ai_engine.speech_metrics import compute_communication_metrics


class TestSpeechMetrics(unittest.TestCase):
    def test_wpm_and_filler_words(self):
        transcript = (
            "Um I would basically use Redis for rate limiting, like a sliding window, "
            "and actually store idempotency keys in PostgreSQL."
        )
        metrics = compute_communication_metrics(
            transcript=transcript,
            duration_seconds=30.0,
            pause_count=2,
            longest_pause_seconds=1.45,
        )
        self.assertGreater(metrics.speaking_speed_wpm, 0)
        self.assertEqual(metrics.average_response_seconds, 30)
        # Filler words: Um, basically, like, actually -> 4
        self.assertEqual(metrics.filler_word_count, 4)
        self.assertEqual(metrics.pause_count, 2)
        self.assertEqual(metrics.longest_pause_seconds, 1.45)

    def test_empty_transcript_safe_division(self):
        metrics = compute_communication_metrics(
            transcript="",
            duration_seconds=0.0,
            pause_count=-1,
            longest_pause_seconds=-2.0,
        )
        self.assertEqual(metrics.speaking_speed_wpm, 0)
        self.assertEqual(metrics.average_response_seconds, 1)
        self.assertEqual(metrics.filler_word_count, 0)
        self.assertEqual(metrics.pause_count, 0)
        self.assertEqual(metrics.longest_pause_seconds, 0.0)


if __name__ == "__main__":
    unittest.main()
