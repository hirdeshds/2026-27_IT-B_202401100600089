import json
import re
from typing import Any
import cohere


def _extract_json(text: str) -> Any:
    """Parse JSON from a Cohere response, stripping optional markdown fences."""
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    return json.loads(cleaned)


class CohereInterviewEngine:
    """Orchestrates interview question generation, answer evaluation, and ATS analysis via Cohere."""

    def __init__(self, api_key: str, model: str = "command-a-03-2025") -> None:
        if not api_key or api_key == "your-cohere-api-key-here":
            raise RuntimeError(
                "COHERE_API_KEY is not configured. Set it in src/backend/.env."
            )
        self.client = cohere.AsyncClientV2(api_key=api_key)
        self.model = model

    async def _chat_json(self, system_prompt: str, user_prompt: str) -> Any:
        response = await self.client.chat(
            model=self.model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.3,
        )
        content_blocks = getattr(response.message, "content", []) or []
        text = "".join(
            getattr(block, "text", "") for block in content_blocks if hasattr(block, "text")
        )
        return _extract_json(text)

    async def generate_questions(
        self,
        role: str,
        category: str,
        experience_level: str,
        difficulty: str,
        count: int,
        resume_text: str | None = None,
    ) -> list[dict[str, str]]:
        system_prompt = (
            "You are a senior technical interviewer. Return ONLY valid JSON: an array of objects, "
            "each with keys 'question' (string) and 'topic' (short 2-4 word string)."
        )
        resume_context = (
            f"\nCandidate Resume Context:\n{resume_text[:2500]}\n"
            if resume_text
            else ""
        )
        user_prompt = (
            f"Generate {count} realistic {category} interview questions for a {experience_level} "
            f"{role} candidate at {difficulty} difficulty.{resume_context}"
        )
        data = await self._chat_json(system_prompt, user_prompt)
        if not isinstance(data, list):
            raise ValueError("Cohere returned unexpected format for interview questions.")
        return [
            {
                "question": str(item.get("question", "")).strip(),
                "topic": str(item.get("topic", category)).strip(),
            }
            for item in data[:count]
            if item.get("question")
        ]

    async def evaluate_answer(
        self,
        role: str,
        category: str,
        question: str,
        topic: str,
        answer: str,
    ) -> dict[str, Any]:
        system_prompt = (
            "You are an objective engineering interview evaluator. Return ONLY valid JSON with keys: "
            "'score' (integer 0-100), 'technical' (integer 0-100), 'communication' (integer 0-100), "
            "'relevance' (integer 0-100), 'completeness' (integer 0-100), 'ai_evaluation' (string), "
            "'improvement_suggestion' (string), 'suggested_better_answer' (string)."
        )
        user_prompt = (
            f"Role: {role}\nCategory: {category}\nTopic: {topic}\n"
            f"Question: {question}\nCandidate Answer: {answer}"
        )
        data = await self._chat_json(system_prompt, user_prompt)
        return {
            "score": int(data.get("score", 0)),
            "technical": int(data.get("technical", 0)),
            "communication": int(data.get("communication", 0)),
            "relevance": int(data.get("relevance", 0)),
            "completeness": int(data.get("completeness", 0)),
            "ai_evaluation": str(data.get("ai_evaluation", "")),
            "improvement_suggestion": str(data.get("improvement_suggestion", "")),
            "suggested_better_answer": str(data.get("suggested_better_answer", "")),
        }

    async def generate_session_summary(
        self,
        role: str,
        category: str,
        qa_results: list[dict[str, Any]],
        measured_comm: dict[str, Any],
    ) -> dict[str, Any]:
        system_prompt = (
            "You are a senior hiring manager summarizing an interview. Return ONLY valid JSON with keys: "
            "'title' (concise 3-6 word session title), 'overall_assessment' (string), "
            "'strengths' (array of 2-4 concise strings), 'improvements' (array of 2-4 concise strings), "
            "'communication_qualitative' (string commenting on delivery)."
        )
        user_prompt = (
            f"Role: {role}\nCategory: {category}\n"
            f"Measured Communication Metrics: {json.dumps(measured_comm)}\n"
            f"Question Evaluations: {json.dumps(qa_results)[:4000]}"
        )
        data = await self._chat_json(system_prompt, user_prompt)
        return {
            "title": str(data.get("title", f"{category} · {role}")),
            "overall_assessment": str(data.get("overall_assessment", "")),
            "strengths": [str(s) for s in data.get("strengths", [])],
            "improvements": [str(i) for i in data.get("improvements", [])],
            "communication_qualitative": str(data.get("communication_qualitative", "")),
        }

    async def analyze_resume(
        self,
        resume_text: str,
        job_description: str,
        target_role: str,
    ) -> dict[str, Any]:
        system_prompt = (
            "You are an ATS and technical recruiting specialist. Return ONLY valid JSON with keys: "
            "'ats_score' (int 0-100), 'skills_match_percent' (int 0-100), "
            "'identified_skills' (array of strings), 'missing_skills' (array of strings), "
            "'skill_gap_rows' (array of objects with 'skill' string, 'required' int 0-100, 'current' int 0-100, 'status' 'Strong'|'Good'|'Gap'), "
            "'experience_analysis' (string), 'project_analysis' (string), "
            "'formatting_feedback' (array of strings), 'recommendations' (array of strings)."
        )
        user_prompt = (
            f"Target Role: {target_role}\n\n"
            f"Job Description:\n{job_description[:3000]}\n\n"
            f"Resume Text:\n{resume_text[:4500]}"
        )
        return await self._chat_json(system_prompt, user_prompt)
