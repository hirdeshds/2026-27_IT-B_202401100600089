from typing import Literal
from pydantic import BaseModel, Field, field_validator


def _clamp_score(v: int | float) -> int:
    return max(0, min(100, int(round(float(v)))))


class GeneratedQuestionItem(BaseModel):
    question: str = Field(min_length=5, max_length=1000)
    topic: str = Field(default="General", min_length=1, max_length=80)


class AdaptiveFollowupOutput(BaseModel):
    question: str = Field(min_length=5, max_length=1000)
    topic: str = Field(default="General", min_length=1, max_length=80)
    next_question_reason: str = Field(default="")
    difficulty_adjustment: Literal["decrease", "maintain", "increase"] = "maintain"
    missing_concepts: list[str] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)


class AnswerEvaluationOutput(BaseModel):
    score: int = Field(ge=0, le=100)
    technical: int = Field(ge=0, le=100)
    communication: int = Field(ge=0, le=100)
    relevance: int = Field(ge=0, le=100)
    completeness: int = Field(ge=0, le=100)
    ai_evaluation: str = Field(default="")
    improvement_suggestion: str = Field(default="")
    suggested_better_answer: str = Field(default="")

    @field_validator("score", "technical", "communication", "relevance", "completeness", mode="before")
    @classmethod
    def clamp_scores(cls, v: int | float) -> int:
        return _clamp_score(v)


class SessionSummaryOutput(BaseModel):
    title: str = Field(default="Interview Session", min_length=1, max_length=120)
    overall_assessment: str = Field(default="")
    strengths: list[str] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)
    communication_qualitative: str = Field(default="")


class SkillGapRowOutput(BaseModel):
    skill: str = Field(min_length=1, max_length=120)
    required: int = Field(ge=0, le=100)
    current: int = Field(ge=0, le=100)
    status: Literal["Strong", "Good", "Gap"]

    @field_validator("required", "current", mode="before")
    @classmethod
    def clamp_pct(cls, v: int | float) -> int:
        return _clamp_score(v)


class ResumeAnalysisOutput(BaseModel):
    ats_score: int = Field(ge=0, le=100)
    skills_match_percent: int = Field(ge=0, le=100)
    identified_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    skill_gap_rows: list[SkillGapRowOutput] = Field(default_factory=list)
    experience_analysis: str = Field(default="")
    project_analysis: str = Field(default="")
    formatting_feedback: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)

    @field_validator("ats_score", "skills_match_percent", mode="before")
    @classmethod
    def clamp_ats(cls, v: int | float) -> int:
        return _clamp_score(v)


class AIUsageTelemetry(BaseModel):
    operation: str
    model: str
    latency_ms: float = Field(ge=0.0)
    input_tokens: int = Field(default=0, ge=0)
    output_tokens: int = Field(default=0, ge=0)
    total_tokens: int = Field(default=0, ge=0)
    attempts: int = Field(default=1, ge=1)
