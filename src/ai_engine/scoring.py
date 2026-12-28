from typing import Any


CATEGORY_WEIGHTS: dict[str, dict[str, float]] = {
    "Technical": {
        "technical": 0.45,
        "completeness": 0.25,
        "relevance": 0.20,
        "communication": 0.10,
    },
    "HR / Behavioral": {
        "communication": 0.40,
        "relevance": 0.30,
        "completeness": 0.20,
        "technical": 0.10,
    },
    "Mixed": {
        "technical": 0.30,
        "communication": 0.25,
        "relevance": 0.25,
        "completeness": 0.20,
    },
}


def compute_weighted_answer_score(
    category: str,
    sub_scores: dict[str, int],
    speaking_speed_wpm: int | None = None,
    filler_word_count: int | None = None,
) -> int:
    """Compute a deterministic category-weighted score calibrated with measured delivery."""
    weights = CATEGORY_WEIGHTS.get(category, CATEGORY_WEIGHTS["Mixed"])
    weighted = (
        sub_scores.get("technical", 0) * weights["technical"]
        + sub_scores.get("communication", 0) * weights["communication"]
        + sub_scores.get("relevance", 0) * weights["relevance"]
        + sub_scores.get("completeness", 0) * weights["completeness"]
    )

    adjustment = 0.0
    if speaking_speed_wpm is not None and speaking_speed_wpm > 0:
        if 115 <= speaking_speed_wpm <= 165:
            adjustment += 2.0
        elif speaking_speed_wpm < 85 or speaking_speed_wpm > 195:
            adjustment -= 3.0

    if filler_word_count is not None:
        if filler_word_count >= 10:
            adjustment -= 3.0
        elif filler_word_count >= 5:
            adjustment -= 1.0

    return max(0, min(100, round(weighted + adjustment)))


def calibrate_evaluation_scores(
    category: str,
    ai_eval: dict[str, Any],
    speaking_speed_wpm: int | None = None,
    filler_word_count: int | None = None,
) -> dict[str, Any]:
    """Return a copy of ai_eval with deterministically calibrated overall score."""
    calibrated_score = compute_weighted_answer_score(
        category=category,
        sub_scores=ai_eval,
        speaking_speed_wpm=speaking_speed_wpm,
        filler_word_count=filler_word_count,
    )
    return {**ai_eval, "score": calibrated_score}
