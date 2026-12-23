# 2. System Architecture & Design

---

## 2.1 High-Level Architecture

```mermaid
flowchart LR
    Client["Next.js Frontend (src/frontend)"] -->|REST + JWT| API["FastAPI Backend (src/backend)"]
    API -->|Prompting & Eval| AI["AI Engine (src/ai_engine)"]
    AI -->|LLM Inference| Cohere["Cohere AI API"]
    API -->|Persistent Storage| Mongo[("MongoDB")]
    API -->|Cache & Live State| Redis[("Redis")]
```

---

## 2.2 Module Responsibilities
1. **Presentation Layer (`src/frontend`)**: Next.js App Router, TypeScript, Tailwind CSS v4, custom SVG charts, responsive desktop/tablet/mobile layouts.
2. **API Layer (`src/backend`)**: FastAPI async routers (`auth`, `dashboard`, `interviews`, `resume`, `analytics`, `settings`), Pydantic v2 validation, JWT security middleware.
3. **AI & Analytics Layer (`src/ai_engine`)**:
   - `cohere_client.py`: Async Cohere V2 client for question generation, answer evaluation, session summaries, and ATS resume analysis.
   - `speech_metrics.py`: Deterministic WPM, response duration, and filler-word counting.
   - `resume_parser.py`: PDF (`pypdf`) and DOCX (`python-docx`) text extraction.
4. **Data Layer**:
   - **MongoDB**: Primary store for `users`, `interviews`, and `resumes` collections with compound indexes on `(user_id, created_at)`.
   - **Redis**: Caches `dashboard:overview:{user_id}`, `analytics:{period}:{user_id}`, `interview_report:{id}`, `resume:analysis:{hash}`, and `live_session:{id}` with automatic invalidation on writes.

---

## 2.3 MongoDB Collections

| Collection | Key Fields | Indexes |
| :--- | :--- | :--- |
| `users` | `_id`, `name`, `email`, `password_hash`, `target_role`, `settings`, `created_at` | `email` (unique) |
| `interviews` | `_id`, `user_id`, `title`, `category`, `role`, `difficulty`, `status`, `score`, `sub_scores`, `measured_communication`, `ai_feedback`, `questions`, `answers`, `created_at` | `(user_id, created_at)` |
| `resumes` | `_id`, `user_id`, `file_name`, `target_role`, `job_description`, `resume_text`, `ats_score`, `skills_match_percent`, `identified_skills`, `missing_skills`, `skill_gap_rows`, `created_at` | `(user_id, created_at)` |
