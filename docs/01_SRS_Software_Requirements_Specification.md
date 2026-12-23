# 1. Software Requirements Specification (SRS)
## Project: InterviewAI — AI-Powered Interview Preparation Platform

---

## 1.1 Purpose & Scope
**InterviewAI** is a full-stack web platform designed to help students, fresh graduates, and software professionals prepare for technical and behavioral job interviews through AI-driven mock interviews, objective speech/delivery diagnostics, performance analytics, and ATS resume evaluation.

### Target Roles (Phase 1)
- Software Engineer (SWE)
- Backend Developer
- AI Engineer
- Data Analyst

---

## 1.2 User Personas
1. **Final-Year Engineering Student / New Grad**: Needs structured practice for technical fundamentals, STAR behavioral answers, and ATS resume optimization.
2. **Experienced Software Engineer**: Needs system design & architecture mock rounds with concise, measurable delivery feedback.

---

## 1.3 Functional Requirements

| ID | Module | Requirement Description |
| :--- | :--- | :--- |
| **FR-1** | **Authentication** | Users shall be able to register (`/signup`), sign in (`/login`), and request password recovery (`/forgot-password`) with JWT-based session tokens. |
| **FR-2** | **Dashboard Overview** | Users shall view aggregated KPIs (completed interviews, average score, practice time, streak), score trends, quick actions, and recent sessions. |
| **FR-3** | **Mock Interview Setup** | Users shall configure interview type (`Technical`, `HR / Behavioral`, `Mixed`), target role, experience level, difficulty, question count, duration, and resume personalization. |
| **FR-4** | **Live Interview Studio** | Users shall complete timed interviews via microphone recording (with waveform visualization) or text input, with real-time AI state indicators. |
| **FR-5** | **Results & AI Feedback** | Users shall receive an overall score, sub-scores, question-wise evaluations, suggested model answers, and separate **Measured Communication Metrics** vs. **AI Qualitative Notes**. |
| **FR-6** | **ATS Resume Analyzer** | Users shall upload PDF/DOCX resumes and a job description to receive ATS compatibility estimates, identified/missing skills, and a **Skill Gap Analysis**. |
| **FR-7** | **Analytics, History & Settings** | Users shall filter weekly/monthly analytics, search/sort/paginate/delete interview history, and manage profile, AI preferences, and theme (`Light` / `Dark` / `System`). |

---

## 1.4 Non-Functional Requirements
- **Performance**: Redis caching for dashboard, analytics, and report queries; target LCP < 2.5s and CLS < 0.1 on frontend.
- **Security**: Passwords hashed with `bcrypt` (`passlib`); stateless JWT bearer auth; secrets isolated in `.env` (excluded via `.gitignore`).
- **Accessibility**: WCAG 2.2 AA contrast ratios (≥ 4.5:1), keyboard navigation, skip-to-content link, and `prefers-reduced-motion` support.
- **Maintainability**: Modular separation across `src/frontend`, `src/backend`, `src/ai_engine`, `docs/`, and `test/`.
