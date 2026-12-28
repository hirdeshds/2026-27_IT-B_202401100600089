from .speech_metrics import compute_communication_metrics
from .scoring import calibrate_evaluation_scores, compute_weighted_answer_score

__all__ = [
    "CohereInterviewEngine",
    "ResumeRAGPipeline",
    "calibrate_evaluation_scores",
    "compute_communication_metrics",
    "compute_weighted_answer_score",
    "extract_resume_text",
]


def __getattr__(name: str):
    if name == "CohereInterviewEngine":
        from .cohere_client import CohereInterviewEngine

        return CohereInterviewEngine
    if name == "ResumeRAGPipeline":
        from .resume_rag import ResumeRAGPipeline

        return ResumeRAGPipeline
    if name == "extract_resume_text":
        from .resume_parser import extract_resume_text

        return extract_resume_text
    raise AttributeError(f"module 'ai_engine' has no attribute {name!r}")
