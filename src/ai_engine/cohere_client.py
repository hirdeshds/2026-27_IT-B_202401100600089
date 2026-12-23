import json
from typing import Any
from langchain_cohere import ChatCohere
from langchain_core.output_parsers import JsonOutputParser
from langchain_core.prompts import ChatPromptTemplate


class CohereInterviewEngine:
    """LangChain + ChatCohere orchestration for interview Q&A, evaluation, and RAG ATS analysis."""

    def __init__(self, api_key: str, model: str = "command-a-03-2025") -> None:
        if not api_key or api_key == "your-cohere-api-key-here":
            raise RuntimeError("COHERE_API_KEY is not configured.")
        self.llm = ChatCohere(
            cohere_api_key=api_key,
            model=model,
            temperature=0.3,
        )
        self.json_parser = JsonOutputParser()

    async def _invoke_json(self, system_prompt: str, user_prompt: str, variables: dict[str, Any]) -> Any:
        prompt = ChatPromptTemplate.from_messages(
            [
                ("system", system_prompt),
                ("human", user_prompt),
            ]
        )
        chain = prompt | self.llm | self.json_parser
        return await chain.ainvoke(variables)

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
        data = await self._invoke_json(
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
        if not isinstance(data, list):
            raise ValueError("Unexpected response format for interview questions.")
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
        data = await self._invoke_json(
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
        )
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
        data = await self._invoke_json(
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
        )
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
        retrieved_chunks: list[str] | None = None,
    ) -> dict[str, Any]:
        rag_section = (
            "\nTop RAG-Retrieved Resume Sections Matching Job Description:\n"
            + "\n---\n".join(retrieved_chunks)
            if retrieved_chunks
            else ""
        )
        return await self._invoke_json(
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
        )
