# 3. UML & Data Flow Diagrams

---

## 3.1 Level 0 Data Flow Diagram (Context)

```mermaid
flowchart LR
    Candidate["Candidate"] -->|Config, Answers, Resume| System["InterviewAI Platform"]
    System -->|Scores, Feedback, ATS Report| Candidate
    System <-->|Questions & Evaluations| Cohere["Cohere AI API"]
    System <-->|Records & Profiles| DB[("MongoDB & Redis")]
```

---

## 3.2 Sequence Diagram — Live Mock Interview Flow

```mermaid
sequenceDiagram
    actor U as Candidate
    participant FE as Next.js Frontend
    participant API as FastAPI Backend
    participant R as Redis
    participant M as MongoDB
    participant AI as Cohere AI Engine

    U->>FE: Configure & Start Interview
    FE->>API: POST /api/interviews/start
    API->>AI: generate_questions(role, category, difficulty)
    AI-->>API: Questions JSON
    API->>M: Insert session document
    API->>R: Cache live_session:{id}
    API-->>FE: session_id + questions

    loop For each question
        U->>FE: Record/Type Answer & Submit
        FE->>API: POST /api/interviews/{id}/answer
        API->>API: compute_communication_metrics()
        API->>AI: evaluate_answer()
        AI-->>API: Score & Suggestions
        API->>M: Push answer record
        API-->>FE: Answer evaluation
    end

    U->>FE: Finish Interview
    FE->>API: POST /api/interviews/{id}/complete
    API->>AI: generate_session_summary()
    API->>M: Update final report
    API->>R: Invalidate dashboard & analytics caches
    API-->>FE: Complete Diagnostic Report
```

---

## 3.3 Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ INTERVIEWS : "completes"
    USERS ||--o{ RESUMES : "uploads"
    USERS {
        objectId _id PK
        string name
        string email
        string target_role
        object settings
    }
    INTERVIEWS {
        objectId _id PK
        string user_id FK
        string category
        string role
        int score
        string status
        array answers
    }
    RESUMES {
        objectId _id PK
        string user_id FK
        string target_role
        int ats_score
        array identified_skills
        array missing_skills
    }
```
