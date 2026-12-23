import re
from dataclasses import dataclass

FILLER_PATTERNS = [
    r"\bum+\b",
    r"\buh+\b",
    r"\ber+\b",
    r"\blike\b",
    r"\bbasically\b",
    r"\bactually\b",
    r"\bliterally\b",
    r"\bkind of\b",
    r"\bsort of\b",
    r"\byou know\b",
]


@dataclass
class MeasuredCommunicationMetrics:
    speaking_speed_wpm: int
    average_response_seconds: int
    filler_word_count: int
    pause_count: int
    longest_pause_seconds: float


def compute_communication_metrics(
    transcript: str,
    duration_seconds: float,
    pause_count: int = 0,
    longest_pause_seconds: float = 0.0,
) -> MeasuredCommunicationMetrics:
    """Compute deterministic delivery metrics directly from transcript and timing."""
    words = re.findall(r"\b\w+(?:'\w+)?\b", transcript or "")
    word_count = len(words)
    safe_duration = max(1.0, float(duration_seconds or 1.0))
    wpm = round((word_count / safe_duration) * 60)

    lowered = (transcript or "").lower()
    filler_count = sum(len(re.findall(pattern, lowered)) for pattern in FILLER_PATTERNS)

    return MeasuredCommunicationMetrics(
        speaking_speed_wpm=wpm,
        average_response_seconds=round(safe_duration),
        filler_word_count=filler_count,
        pause_count=max(0, int(pause_count)),
        longest_pause_seconds=round(max(0.0, float(longest_pause_seconds)), 2),
    )
