# InterviewAI — AI Interview Preparation Platform

An AI-powered mock interview and career preparation platform designed to help candidates practice, analyze, and excel in technical and behavioral job interviews.

## Key Features

* **AI Mock Interviews:** Role-tailored technical, behavioral, and mixed interview simulations powered by Cohere AI.
* **Measured Communication Diagnostics:** Deterministic WPM, response duration, pause, and filler-word analysis separated from AI qualitative rubrics.
* **ATS Resume Analyzer:** PDF/DOCX parsing, ATS compatibility scoring, and Skill Gap Analysis against target job descriptions.
* **Performance Analytics & History:** Weekly/monthly score trends, topic breakdowns, and searchable session reports.

## Tech Stack

* **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS
* **Backend:** Python, FastAPI, Pydantic v2, JWT Auth
* **AI Engine:** Cohere AI API (`cohere`), deterministic speech & ATS parsers (`pypdf`, `python-docx`)
* **Database & Cache:** MongoDB (`motor`), Redis (`redis.asyncio`)

## Software Engineering Project Structure

```
├── docs/                                         # SDLC Documentation
│   ├── 01_SRS_Software_Requirements_Specification.md
│   ├── 02_System_Architecture_and_Design.md
│   ├── 03_UML_and_DFD_Diagrams.md
│   ├── 04_Testing_and_QA_Plan.md
│   └── 05_Deployment_and_Setup_Guide.md
├── src/
│   ├── frontend/                                 # Next.js + Tailwind CSS application
│   ├── backend/                                  # FastAPI REST API, MongoDB & Redis
│   │   ├── app/
│   │   │   ├── core/                             # Security & JWT auth
│   │   │   ├── db/                               # MongoDB & Redis clients
│   │   │   ├── models/                           # Pydantic schemas
│   │   │   └── routers/                          # API endpoints
│   │   ├── .env.example
│   │   ├── main.py
│   │   └── requirements.txt
│   └── ai_engine/                                # Cohere LLM & speech/ATS engine
│       ├── cohere_client.py
│       ├── speech_metrics.py
│       └── resume_parser.py
├── test/                                         # Unit & integration test suites
│   └── unit/
│       └── test_speech_metrics.py
├── experiment/                                   # R&D notebooks and prototypes
├── session/                                      # Session artifacts
├── BACKEND_SETUP.md                              # Step-by-step backend & DB setup
├── LICENSE
└── README.md
```

## Getting Started

1. **Frontend setup:**
   ```bash
   cd src/frontend
   npm install
   npm run dev
   ```
2. **Backend & AI Engine setup:**
   See [BACKEND_SETUP.md](BACKEND_SETUP.md) for MongoDB, Redis, Cohere API key, and `uvicorn` setup.
3. **Run Unit Tests:**
   ```bash
   python -m unittest discover -s test -v
   ```

## The Team

* **Hirdesh** (Team Lead)
* **Mahek Bhatia**
* **Janhavi Srivastava**

## License
MIT License
