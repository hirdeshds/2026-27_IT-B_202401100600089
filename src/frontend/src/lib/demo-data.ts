export type InterviewCategory = "Technical" | "HR / Behavioral" | "Mixed";
export type JobRole =
  | "Software Engineer"
  | "AI Engineer"
  | "Data Analyst"
  | "Backend Developer";
export type ExperienceLevel = "Beginner" | "Intermediate" | "Advanced";
export type DifficultyLevel = "Easy" | "Medium" | "Hard";

export interface QuestionAnalysis {
  id: string;
  question: string;
  topic: string;
  candidateAnswer: string;
  aiEvaluation: string;
  score: number;
  improvementSuggestion: string;
  suggestedBetterAnswer: string;
  durationSeconds: number;
}

export interface InterviewRecord {
  id: string;
  title: string;
  category: InterviewCategory;
  role: JobRole;
  date: string;
  duration: string;
  durationMinutes: number;
  score: number;
  status: "Completed" | "In Review";
  subScores: {
    technical: number;
    communication: number;
    relevance: number;
    completeness: number;
  };
  measuredCommunication: {
    speakingSpeedWpm: number;
    averageResponseSeconds: number;
    fillerWordCount: number;
    pauseCount: number;
    longestPauseSeconds: number;
  };
  aiFeedback: {
    overallAssessment: string;
    strengths: string[];
    improvements: string[];
    communicationQualitative: string;
  };
  questions: QuestionAnalysis[];
}

export const DEMO_USER = {
  name: "Alex Morgan",
  email: "alex.morgan@interviewai.demo",
  role: "Software Engineer Candidate",
  avatarInitials: "AM",
  plan: "Pro",
};

export const DEMO_KPIS = {
  totalInterviews: 18,
  averageScore: 84,
  practiceTimeHours: 12.5,
  streakDays: 7,
};

export const DEMO_PERFORMANCE_BREAKDOWN = {
  overall: 84,
  technical: 86,
  communication: 81,
  answerQuality: 85,
};

export const WEEKLY_TREND_DATA = [
  { label: "Mon", score: 74, technical: 76, behavioral: 71, communication: 72 },
  { label: "Tue", score: 77, technical: 78, behavioral: 75, communication: 74 },
  { label: "Wed", score: 76, technical: 79, behavioral: 73, communication: 76 },
  { label: "Thu", score: 81, technical: 83, behavioral: 78, communication: 79 },
  { label: "Fri", score: 83, technical: 85, behavioral: 80, communication: 81 },
  { label: "Sat", score: 85, technical: 87, behavioral: 82, communication: 83 },
  { label: "Sun", score: 88, technical: 90, behavioral: 85, communication: 86 },
];

export const MONTHLY_TREND_DATA = [
  { label: "Wk 1", score: 69, technical: 71, behavioral: 67, communication: 68 },
  { label: "Wk 2", score: 74, technical: 76, behavioral: 72, communication: 73 },
  { label: "Wk 3", score: 79, technical: 81, behavioral: 77, communication: 78 },
  { label: "Wk 4", score: 84, technical: 86, behavioral: 81, communication: 82 },
  { label: "Wk 5", score: 87, technical: 89, behavioral: 84, communication: 85 },
];

export const DEMO_INTERVIEWS: InterviewRecord[] = [
  {
    id: "int-101",
    title: "Distributed Systems & API Design",
    category: "Technical",
    role: "Backend Developer",
    date: "Dec 21, 2026",
    duration: "32 min",
    durationMinutes: 32,
    score: 88,
    status: "Completed",
    subScores: {
      technical: 91,
      communication: 84,
      relevance: 89,
      completeness: 87,
    },
    measuredCommunication: {
      speakingSpeedWpm: 142,
      averageResponseSeconds: 94,
      fillerWordCount: 6,
      pauseCount: 4,
      longestPauseSeconds: 2.1,
    },
    aiFeedback: {
      overallAssessment:
        "Strong architectural reasoning with clear trade-off analysis around consistency, partitioning, and rate limiting. Your explanations of idempotency keys and Redis-backed sliding windows were accurate and well-structured.",
      strengths: [
        "Clear articulation of CAP theorem trade-offs in payment systems",
        "Proactive discussion of failure modes, retries, and dead-letter queues",
        "Concise, structured answers without drifting off-topic",
      ],
      improvements: [
        "Quantify throughput and storage estimates earlier in system design answers",
        "Reduce filler words ('basically', 'like') during complex transitions",
        "Explicitly state database indexing strategy when discussing query patterns",
      ],
      communicationQualitative:
        "Pacing is confident and natural. Brief pauses before technical definitions helped clarity, though transitions between high-level design and schema details can be tightened.",
    },
    questions: [
      {
        id: "q1",
        question:
          "Design an idempotent payment processing API that handles duplicate client retries safely under high concurrency.",
        topic: "System Design",
        candidateAnswer:
          "I would require an Idempotency-Key header from the client on POST /payments. On the server, we store the key in PostgreSQL with a unique constraint alongside a request hash and status. If a retry arrives while processing, we return 409 or wait; if completed, we return the cached response.",
        aiEvaluation:
          "Accurate core pattern. You correctly identified unique constraints and request payload hashing to detect mismatched retries.",
        score: 91,
        improvementSuggestion:
          "Mention key expiration (TTL), distributed locking or row-level locking (`SELECT FOR UPDATE`), and how you handle partial failures with downstream PSPs.",
        suggestedBetterAnswer:
          "Require a client-generated UUIDv4 `Idempotency-Key` header. Begin a DB transaction inserting `(idempotency_key, request_hash, status='IN_PROGRESS')` with a unique index. If a conflict occurs, inspect the existing row: mismatching hash returns 422; `IN_PROGRESS` returns 409 with `Retry-After`; `COMPLETED` replays the stored status and body. Clean up keys via a 24-hour TTL job.",
        durationSeconds: 108,
      },
      {
        id: "q2",
        question:
          "How would you implement distributed rate limiting across multiple API gateway instances?",
        topic: "Distributed Systems",
        candidateAnswer:
          "We can use Redis as a centralized store with a sliding window log or token bucket implemented via a Lua script so the check-and-increment is atomic. If Redis goes down, we can fail open or fall back to local in-memory limits.",
        aiEvaluation:
          "Strong grasp of atomicity with Lua scripts and graceful degradation.",
        score: 88,
        improvementSuggestion:
          "Compare memory footprint of sliding window log vs sliding window counter for 1M+ active users.",
        suggestedBetterAnswer:
          "Use a Redis-backed sliding window counter (combining current and previous fixed-window counts weighted by elapsed time) executed in a single Lua script for O(1) memory per key and atomic updates. Add local token-bucket fallback with circuit breaking if Redis latency exceeds 15ms.",
        durationSeconds: 86,
      },
      {
        id: "q3",
        question:
          "Explain how database connection pooling works and what happens when pool exhaustion occurs.",
        topic: "Databases",
        candidateAnswer:
          "Connection pooling reuses open TCP/TLS connections to Postgres instead of opening a new one per request. When exhausted, incoming requests queue up waiting for a free connection and eventually time out with 503.",
        aiEvaluation:
          "Clear explanation of the lifecycle and symptom of pool exhaustion.",
        score: 85,
        improvementSuggestion:
          "Reference PgBouncer transaction pooling mode and how `statement_timeout` + `acquireTimeout` prevent cascading thread starvation.",
        suggestedBetterAnswer:
          "A pool maintains a bounded set of warm DB connections, avoiding TCP/TLS handshake and Postgres backend fork overhead. Under exhaustion, requests block up to an acquire timeout before failing fast. Mitigate with PgBouncer in transaction mode, bounded wait queues, and strict `statement_timeout` to stop slow queries from holding connections.",
        durationSeconds: 88,
      },
    ],
  },
  {
    id: "int-102",
    title: "Leadership & Conflict Resolution (STAR)",
    category: "HR / Behavioral",
    role: "Software Engineer",
    date: "Dec 19, 2026",
    duration: "24 min",
    durationMinutes: 24,
    score: 82,
    status: "Completed",
    subScores: {
      technical: 78,
      communication: 86,
      relevance: 84,
      completeness: 80,
    },
    measuredCommunication: {
      speakingSpeedWpm: 136,
      averageResponseSeconds: 82,
      fillerWordCount: 4,
      pauseCount: 3,
      longestPauseSeconds: 1.7,
    },
    aiFeedback: {
      overallAssessment:
        "Empathetic, ownership-driven storytelling. Your examples followed the STAR structure well, especially around cross-team alignment.",
      strengths: [
        "Clear ownership without blaming teammates",
        "Measured speaking pace with minimal filler words",
      ],
      improvements: [
        "End every STAR story with a concrete, quantified outcome",
        "Spend less time on Situation setup and more on your specific Actions",
      ],
      communicationQualitative:
        "Warm, composed delivery. Good vocal clarity and steady cadence throughout.",
    },
    questions: [
      {
        id: "q1",
        question:
          "Tell me about a time you disagreed with a senior engineer or product manager on a technical decision.",
        topic: "Conflict Resolution",
        candidateAnswer:
          "During a checkout redesign, our PM wanted to ship without integration tests to hit a Friday deadline. I proposed a 2-hour focused test suite covering payment callbacks and showed the risk of silent webhook failures. We agreed to ship Monday with those tests.",
        aiEvaluation:
          "Good demonstration of data-backed persuasion and pragmatic compromise.",
        score: 84,
        improvementSuggestion:
          "Add what happened after launch (e.g., whether the tests caught any regressions).",
        suggestedBetterAnswer:
          "Frame the Situation in 15 seconds, highlight how you quantified the revenue risk of untested webhooks, proposed a scoped 2-hour critical-path test suite, and conclude with the measurable result (zero payment incidents in the first 30 days).",
        durationSeconds: 82,
      },
    ],
  },
  {
    id: "int-103",
    title: "LLM Evaluation & RAG Pipelines",
    category: "Mixed",
    role: "AI Engineer",
    date: "Dec 16, 2026",
    duration: "38 min",
    durationMinutes: 38,
    score: 85,
    status: "Completed",
    subScores: {
      technical: 88,
      communication: 82,
      relevance: 86,
      completeness: 84,
    },
    measuredCommunication: {
      speakingSpeedWpm: 148,
      averageResponseSeconds: 102,
      fillerWordCount: 8,
      pauseCount: 5,
      longestPauseSeconds: 2.4,
    },
    aiFeedback: {
      overallAssessment:
        "Solid understanding of hybrid retrieval, chunking strategies, and groundedness evaluation.",
      strengths: [
        "Practical knowledge of BM25 + dense vector reranking",
        "Good awareness of latency vs recall trade-offs",
      ],
      improvements: [
        "Discuss offline evaluation metrics like MRR and NDCG@k more precisely",
        "Slow down slightly when enumerating multi-step pipelines",
      ],
      communicationQualitative:
        "Enthusiastic and knowledgeable; slightly fast pacing on dense technical lists.",
    },
    questions: [],
  },
  {
    id: "int-104",
    title: "SQL Window Functions & Funnel Metrics",
    category: "Technical",
    role: "Data Analyst",
    date: "Dec 12, 2026",
    duration: "28 min",
    durationMinutes: 28,
    score: 79,
    status: "Completed",
    subScores: {
      technical: 81,
      communication: 77,
      relevance: 80,
      completeness: 78,
    },
    measuredCommunication: {
      speakingSpeedWpm: 131,
      averageResponseSeconds: 76,
      fillerWordCount: 9,
      pauseCount: 6,
      longestPauseSeconds: 2.9,
    },
    aiFeedback: {
      overallAssessment:
        "Good SQL fundamentals; edge cases around NULL handling and sessionization need sharper coverage.",
      strengths: ["Clean explanation of `ROW_NUMBER()` vs `DENSE_RANK()`"],
      improvements: ["Clarify cohort retention edge cases before writing queries"],
      communicationQualitative: "Clear, though occasional hesitation on edge-case questions.",
    },
    questions: [],
  },
  {
    id: "int-105",
    title: "Frontend Architecture & Core Web Vitals",
    category: "Technical",
    role: "Software Engineer",
    date: "Dec 08, 2026",
    duration: "30 min",
    durationMinutes: 30,
    score: 86,
    status: "Completed",
    subScores: {
      technical: 89,
      communication: 83,
      relevance: 87,
      completeness: 85,
    },
    measuredCommunication: {
      speakingSpeedWpm: 139,
      averageResponseSeconds: 88,
      fillerWordCount: 5,
      pauseCount: 3,
      longestPauseSeconds: 1.5,
    },
    aiFeedback: {
      overallAssessment:
        "Strong command of React rendering, streaming SSR, and LCP/INP optimization.",
      strengths: ["Accurate diagnosis of layout shift and hydration bottlenecks"],
      improvements: ["Include concrete profiling workflow in Chrome DevTools"],
      communicationQualitative: "Crisp and well-paced.",
    },
    questions: [],
  },
  {
    id: "int-106",
    title: "System Design & Behavioral Screening",
    category: "Mixed",
    role: "Software Engineer",
    date: "Dec 03, 2026",
    duration: "42 min",
    durationMinutes: 42,
    score: 76,
    status: "Completed",
    subScores: {
      technical: 75,
      communication: 78,
      relevance: 76,
      completeness: 74,
    },
    measuredCommunication: {
      speakingSpeedWpm: 154,
      averageResponseSeconds: 68,
      fillerWordCount: 11,
      pauseCount: 7,
      longestPauseSeconds: 3.1,
    },
    aiFeedback: {
      overallAssessment:
        "Good foundational answers, but rushed through requirements gathering.",
      strengths: ["Quick problem decomposition"],
      improvements: ["Ask clarifying constraints before proposing architecture"],
      communicationQualitative: "Slightly fast; pausing for 1–2 seconds will reduce fillers.",
    },
    questions: [],
  },
];

export const DEMO_RECOMMENDATIONS = [
  {
    id: "rec-1",
    title: "Tighten System Design Estimation",
    description:
      "Your last Backend interview scored 91% on architecture but missed QPS/storage math. Practice a 15-min estimation drill.",
    tag: "Technical",
    actionLabel: "Start 15m Drill",
    href: "/dashboard/interviews",
  },
  {
    id: "rec-2",
    title: "Reduce Filler Words Under Time Pressure",
    description:
      "Measured filler rate dropped from 11 to 6 per session. Aim for <4 in your next Behavioral round.",
    tag: "Communication",
    actionLabel: "Practice Behavioral",
    href: "/dashboard/interviews",
  },
  {
    id: "rec-3",
    title: "Close 3 Skill Gaps for Senior SWE Roles",
    description:
      "Your resume is missing Kubernetes, OpenTelemetry, and GraphQL Federation compared to target JDs.",
    tag: "Resume",
    actionLabel: "Open Resume Analyzer",
    href: "/dashboard/resume",
  },
];

export const LIVE_QUESTION_BANK: Record<InterviewCategory, string[]> = {
  Technical: [
    "Design a URL shortener that handles 50,000 redirects per second with low latency and analytics tracking.",
    "How do you prevent race conditions and double-spending in a distributed wallet service?",
    "Explain the difference between optimistic and pessimistic locking, and when you would choose each.",
    "How would you debug a sudden p99 latency spike in a microservice that only happens under production load?",
    "Walk through how you would design a real-time notification system supporting web, mobile push, and email.",
  ],
  "HR / Behavioral": [
    "Tell me about a complex technical project you led from ambiguity to launch. What trade-offs did you make?",
    "Describe a time you received critical feedback on your work. How did you respond and what changed?",
    "Tell me about a production incident or mistake you owned. How did you communicate and prevent recurrence?",
    "How do you prioritize when multiple stakeholders claim their feature is urgent?",
    "Describe a time you mentored or unblocked a teammate who was struggling.",
  ],
  Mixed: [
    "Walk me through the most challenging system you built recently, and explain one architectural decision you would change today.",
    "Tell me about a time you had to balance shipping fast with paying down technical debt.",
    "How would you design an AI-powered document search pipeline, and how would you measure its accuracy?",
    "Describe a disagreement with a teammate about code quality or architecture and how you resolved it.",
    "If you joined our engineering team tomorrow, what would your 30-60-90 day onboarding plan look like?",
  ],
};

export const DEMO_RESUME_ANALYSIS = {
  fileName: "Alex_Morgan_SWE_Resume_2026.pdf",
  atsScore: 82,
  skillsMatchPercent: 78,
  identifiedSkills: [
    "TypeScript",
    "React",
    "Next.js",
    "Node.js",
    "PostgreSQL",
    "Redis",
    "Docker",
    "REST APIs",
    "Python",
    "GitHub Actions",
  ],
  missingSkills: [
    "Kubernetes",
    "OpenTelemetry",
    "Terraform",
    "GraphQL",
  ],
  skillGapRows: [
    { skill: "TypeScript & React", required: 95, current: 92, status: "Strong" },
    { skill: "Distributed Caching (Redis)", required: 85, current: 84, status: "Strong" },
    { skill: "SQL & Schema Optimization", required: 90, current: 80, status: "Good" },
    { skill: "Container Orchestration (K8s)", required: 80, current: 35, status: "Gap" },
    { skill: "Observability (OpenTelemetry)", required: 75, current: 28, status: "Gap" },
  ],
  experienceAnalysis:
    "2 internships and 1 full-stack capstone show clear ownership. Bullet points use strong action verbs, though 3 bullets lack quantified latency or revenue impact.",
  projectAnalysis:
    "Real-time collaborative code editor and distributed task queue projects align well with Backend & Full-Stack SWE roles. Adding architecture metrics (throughput, p95 latency) will boost recruiter conversion.",
  formattingFeedback: [
    "Single-column layout parses cleanly across Greenhouse, Lever, and Workday ATS.",
    "Keep resume strictly to 1 page; current margins are well-balanced at 0.6 in.",
    "Move Skills section above Education for experienced/grad SWE applications.",
  ],
  recommendations: [
    "Quantify impact in Experience bullets (e.g., 'Reduced API p95 latency by 38% via Redis read-through cache').",
    "Add observability keywords (Prometheus, OpenTelemetry, structured logging) if you have hands-on experience.",
    "Tailor your summary line to explicitly mirror the target role title and core stack.",
  ],
  previewText: `ALEX MORGAN
San Francisco, CA  |  alex.morgan@interviewai.demo  |  github.com/alexmorgan

SUMMARY
Software Engineer specializing in TypeScript, Next.js, Node.js, and distributed backend systems. Experienced in building low-latency APIs, PostgreSQL data models, and CI/CD pipelines.

EXPERIENCE
Software Engineering Intern — CloudScale Labs (May 2026 – Aug 2026)
• Built idempotent webhook ingestion service in Node.js + PostgreSQL handling 12k events/min.
• Implemented Redis sliding-window rate limiter reducing abusive traffic spikes by 64%.
• Collaborated with product and QA to automate end-to-end Playwright regression suites.

Backend Developer Intern — FinLedger (Jan 2025 – Apr 2025)
• Refactored ledger reconciliation batch jobs, cutting nightly runtime from 45m to 11m.
• Designed REST endpoints with strict schema validation and OpenAPI documentation.

PROJECTS
Distributed Job Queue — Go, Redis, Docker
• Built priority task scheduler with exponential backoff retries and dead-letter inspection UI.

EDUCATION
B.Tech in Information Technology — Expected May 2027 (GPA: 8.9/10)`,
};

export const ANALYTICS_TOPICS = {
  strongest: [
    { topic: "REST & Idempotent APIs", score: 92, sessions: 6 },
    { topic: "React & Frontend Perf", score: 88, sessions: 5 },
    { topic: "Redis & Caching Patterns", score: 86, sessions: 4 },
  ],
  needsImprovement: [
    { topic: "Capacity & QPS Estimation", score: 68, sessions: 4 },
    { topic: "SQL Query Tuning & Indexes", score: 73, sessions: 5 },
    { topic: "Concise STAR Outcomes", score: 75, sessions: 6 },
  ],
  repeatedWeaknesses: [
    {
      label: "Skipping clarifying constraints at the start of system design",
      frequency: "4 of 7 technical sessions",
    },
    {
      label: "Filler words ('basically', 'kind of') during transitions",
      frequency: "Avg 6.4 per session",
    },
    {
      label: "Missing quantified business impact in behavioral conclusions",
      frequency: "3 of 5 HR sessions",
    },
  ],
};
