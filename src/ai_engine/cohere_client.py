import asyncio
import json
import logging
import time
from typing import Any, TypeVar
from langchain_cohere import ChatCohere
from langchain_core.prompts import ChatPromptTemplate
from pydantic import BaseModel

from .json_recovery import AIOutputValidationError, parse_and_recover_json, validate_model_output
from .schemas import (
    AdaptiveFollowupOutput,
    AIUsageTelemetry,
    AnswerEvaluationOutput,
    GeneratedQuestionItem,
    ResumeAnalysisOutput,
    SessionSummaryOutput,
)

logger = logging.getLogger("interviewai.cohere")
T = TypeVar("T", bound=BaseModel)


class AIReliabilityError(RuntimeError):
    """Raised when Cohere fails after all configured retries/timeouts."""


def _extract_token_usage(ai_message: Any) -> tuple[int, int, int]:
    usage = getattr(ai_message, "usage_metadata", None) or {}
    if isinstance(usage, dict) and usage:
        in_tok = int(usage.get("input_tokens") or 0)
        out_tok = int(usage.get("output_tokens") or 0)
        tot_tok = int(usage.get("total_tokens") or (in_tok + out_tok))
        return in_tok, out_tok, tot_tok

    resp_meta = getattr(ai_message, "response_metadata", None) or {}
    token_usage = resp_meta.get("token_usage") or resp_meta.get("meta", {}).get("tokens") or {}
    in_tok = int(token_usage.get("input_tokens") or 0)
    out_tok = int(token_usage.get("output_tokens") or 0)
    return in_tok, out_tok, in_tok + out_tok


def _message_text(ai_message: Any) -> str:
    content = getattr(ai_message, "content", "")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(
            str(part.get("text", "")) if isinstance(part, dict) else str(part)
            for part in content
        )
    return str(content)


class CohereInterviewEngine:
    """LangChain + ChatCohere orchestration with Pydantic validation, retries, timeouts, and telemetry."""

    def __init__(
        self,
        api_key: str,
        model: str = "command-a-03-2025",
        timeout_seconds: float = 25.0,
        max_retries: int = 2,
        base_backoff_seconds: float = 0.5,
    ) -> None:
        if not api_key or api_key == "your-cohere-api-key-here":
            raise RuntimeError("COHERE_API_KEY is not configured.")
        self.model = model
        self.timeout_seconds = timeout_seconds
        self.max_retries = max_retries
        self.base_backoff_seconds = base_backoff_seconds
        self.last_telemetry: AIUsageTelemetry | None = None
        self.llm = ChatCohere(
            cohere_api_key=api_key,
            model=model,
            temperature=0.3,
        )

    async def _invoke_with_retry(
        self,
        operation: str,
        system_prompt: str,
        user_prompt: str,
        variables: dict[str, Any],
    ) -> str:
        prompt = ChatPromptTemplate.from_messages(
            [
                ("system", system_prompt),
                ("human", user_prompt),
            ]
        )
        chain = prompt | self.llm

        started = time.perf_counter()
        last_exc: Exception | None = None
        total_in = 0
        total_out = 0

        for attempt in range(1, self.max_retries + 2):
            try:
                ai_msg = await asyncio.wait_for(
                    chain.ainvoke(variables),
                    timeout=self.timeout_seconds,
                )
                in_tok, out_tok, _tot = _extract_token_usage(ai_msg)
                total_in += in_tok
                total_out += out_tok
                raw_text = _message_text(ai_msg)

                latency_ms = round((time.perf_counter() - started) * 1000, 2)
                self.last_telemetry = AIUsageTelemetry(
                    operation=operation,
                    model=self.model,
                    latency_ms=latency_ms,
                    input_tokens=total_in,
                    output_tokens=total_out,
                    total_tokens=total_in + total_out,
                    attempts=attempt,
                )
                logger.info(
                    "AI call op=%s model=%s latency_ms=%.2f in_tok=%d out_tok=%d attempts=%d",
                    operation,
                    self.model,
                    latency_ms,
                    total_in,
                    total_out,
                    attempt,
                )
                return raw_text
            except Exception as exc:
                last_exc = exc
                logger.warning(
                    "AI call failed op=%s attempt=%d/%d err=%s",
                    operation,
                    attempt,
                    self.max_retries + 1,
                    exc,
                )
                if attempt <= self.max_retries:
                    await asyncio.sleep(self.base_backoff_seconds * (2 ** (attempt - 1)))

        raise AIReliabilityError(
            f"Cohere {operation} failed after {self.max_retries + 1} attempts: {last_exc}"
        ) from last_exc

    async def _invoke_structured(
        self,
        operation: str,
        system_prompt: str,
        user_prompt: str,
        variables: dict[str, Any],
        schema_cls: type[T],
    ) -> T:
        last_err: Exception | None = None
        for attempt in range(1, self.max_retries + 2):
            raw_text = await self._invoke_with_retry(
                operation=operation,
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                variables=variables,
            )
            try:
                return validate_model_output(raw_text, schema_cls)
            except AIOutputValidationError as exc:
                last_err = exc
                logger.warning(
                    "AI JSON/schema recovery failed op=%s attempt=%d err=%s",
                    operation,
                    attempt,
                    exc,
                )
                if attempt <= self.max_retries:
                    await asyncio.sleep(self.base_backoff_seconds * (2 ** (attempt - 1)))
        raise AIReliabilityError(f"Structured output validation failed for {operation}: {last_err}") from last_err

    async def generate_questions(
        self,
        role: str,
        category: str,
        experience_level: str,
        difficulty: str,
        count: int,
        resume_context_chunks: list[str] | None = None,
    ) -> list[dict[str, str]]:
        rag_block = (
            "\nRelevant Candidate Resume Excerpts (via RAG):\n"
            + "\n---\n".join(resume_context_chunks)
            if resume_context_chunks
            else "No resume context provided."
        )
        raw_text = await self._invoke_with_retry(
            operation="generate_questions",
            system_prompt=(
                "You are a senior technical interviewer. Return ONLY valid JSON: an array of objects, "
                "each with keys 'question' (string) and 'topic' (short 2-4 word string)."
            ),
            user_prompt=(
                "Generate {count} realistic {category} interview questions for a {experience_level} "
                "{role} candidate at {difficulty} difficulty.\n{rag_block}"
            ),
            variables={
                "count": count,
                "category": category,
                "experience_level": experience_level,
                "role": role,
                "difficulty": difficulty,
                "rag_block": rag_block,
            },
        )
        data = parse_and_recover_json(raw_text)
        if not isinstance(data, list):
            raise AIOutputValidationError("Expected a JSON array of interview questions.")
        validated = [GeneratedQuestionItem.model_validate(item).model_dump() for item in data[:count]]
        if not validated:
            raise AIOutputValidationError("AI returned zero valid interview questions.")
        return validated

    async def evaluate_answer(
        self,
        role: str,
        category: str,
        question: str,
        topic: str,
        answer: str,
    ) -> dict[str, Any]:
        result = await self._invoke_structured(
            operation="evaluate_answer",
            system_prompt=(
                "You are an objective engineering interview evaluator. Return ONLY valid JSON with keys: "
                "'score' (integer 0-100), 'technical' (integer 0-100), 'communication' (integer 0-100), "
                "'relevance' (integer 0-100), 'completeness' (integer 0-100), 'ai_evaluation' (string), "
                "'improvement_suggestion' (string), 'suggested_better_answer' (string)."
            ),
            user_prompt=(
                "Role: {role}\nCategory: {category}\nTopic: {topic}\n"
                "Question: {question}\nCandidate Answer: {answer}"
            ),
            variables={
                "role": role,
                "category": category,
                "topic": topic,
                "question": question,
                "answer": answer,
            },
            schema_cls=AnswerEvaluationOutput,
        )
        return result.model_dump()

    async def generate_followup_question(
        self,
        *,
        role: str,
        category: str,
        experience_level: str,
        difficulty: str,
        previous_question: str,
        previous_topic: str,
        previous_answer: str,
        previous_score: int = 70,
        previous_questions: list[str] | None = None,
        previous_qa_history: list[dict[str, Any]] | None = None,
        resume_context: str | None = None,
    ) -> dict[str, Any]:
        prior_q_block = "\n".join(f"- {q}" for q in (previous_questions or [])) or "None"
        history_block = (
            json.dumps(previous_qa_history[-5:])[:2000]
            if previous_qa_history
            else "[]"
        )
        resume_block = (resume_context or "")[:1200] or "No resume context."

        result = await self._invoke_structured(
            operation="generate_followup_question",
            system_prompt=(
                "You are a senior interviewer conducting a real-time adaptive interview. "
                "Analyze the candidate's latest answer in context:\n"
                "- If weak (<60): ask a simpler clarification question on the missing concept without changing topics.\n"
                "- If strong (>=80): ask a deeper technical follow-up and set difficulty_adjustment='increase'.\n"
                "- If irrelevant/incomplete: politely redirect to the original topic.\n"
                "- NEVER repeat any question from Prior Questions.\n"
                "Return ONLY valid JSON with keys: 'question' (string), 'topic' (2-4 words), "
                "'next_question_reason' (string), 'difficulty_adjustment' ('decrease'|'maintain'|'increase'), "
                "'missing_concepts' (array of strings), 'strengths' (array of strings), 'weaknesses' (array of strings)."
            ),
            user_prompt=(
                "Role: {role}\nCategory: {category}\nExperience: {experience_level}\n"
                "Current Difficulty: {difficulty}\nLatest Score: {previous_score}/100\n"
                "Previous Topic: {previous_topic}\nPrevious Question: {previous_question}\n"
                "Candidate Answer: {previous_answer}\n\n"
                "Prior Questions (DO NOT REPEAT):\n{prior_q_block}\n\n"
                "Recent Q&A History:\n{history_block}\n\n"
                "Resume Context:\n{resume_block}"
            ),
            variables={
                "role": role,
                "category": category,
                "experience_level": experience_level,
                "difficulty": difficulty,
                "previous_score": previous_score,
                "previous_topic": previous_topic,
                "previous_question": previous_question,
                "previous_answer": previous_answer[:3000],
                "prior_q_block": prior_q_block[:1500],
                "history_block": history_block,
                "resume_block": resume_block,
            },
            schema_cls=AdaptiveFollowupOutput,
        )
        return result.model_dump()

    async def generate_session_summary(
        self,
        role: str,
        category: str,
        qa_results: list[dict[str, Any]],
        measured_comm: dict[str, Any],
    ) -> dict[str, Any]:
        result = await self._invoke_structured(
            operation="generate_session_summary",
            system_prompt=(
                "You are a senior hiring manager summarizing an interview. Return ONLY valid JSON with keys: "
                "'title' (concise 3-6 word session title), 'overall_assessment' (string), "
                "'strengths' (array of 2-4 concise strings), 'improvements' (array of 2-4 concise strings), "
                "'communication_qualitative' (string commenting on delivery)."
            ),
            user_prompt=(
                "Role: {role}\nCategory: {category}\n"
                "Measured Communication Metrics: {measured_comm}\n"
                "Question Evaluations: {qa_results}"
            ),
            variables={
                "role": role,
                "category": category,
                "measured_comm": json.dumps(measured_comm),
                "qa_results": json.dumps(qa_results)[:4000],
            },
            schema_cls=SessionSummaryOutput,
        )
        return result.model_dump()

    async def analyze_resume(
        self,
        resume_text: str,
        job_description: str,
        target_role: str,
        retrieved_chunks: list[str] | None = None,
    ) -> dict[str, Any]:
        rag_section = (
            "\nTop RAG-Retrieved Resume Sections Matching Job Description:\n"
            + "\n---\n".join(retrieved_chunks)
            if retrieved_chunks
            else ""
        )
        result = await self._invoke_structured(
            operation="analyze_resume",
            system_prompt=(
                "You are an ATS and technical recruiting specialist. Return ONLY valid JSON with keys: "
                "'ats_score' (int 0-100), 'skills_match_percent' (int 0-100), "
                "'identified_skills' (array of strings), 'missing_skills' (array of strings), "
                "'skill_gap_rows' (array of objects with 'skill' string, 'required' int 0-100, 'current' int 0-100, 'status' 'Strong'|'Good'|'Gap'), "
                "'experience_analysis' (string), 'project_analysis' (string), "
                "'formatting_feedback' (array of strings), 'recommendations' (array of strings)."
            ),
            user_prompt=(
                "Target Role: {target_role}\n\n"
                "Job Description:\n{job_description}\n"
                "{rag_section}\n\n"
                "Full Resume Text:\n{resume_text}"
            ),
            variables={
                "target_role": target_role,
                "job_description": job_description[:3000],
                "rag_section": rag_section,
                "resume_text": resume_text[:4500],
            },
            schema_cls=ResumeAnalysisOutput,
        )
        return result.model_dump()
