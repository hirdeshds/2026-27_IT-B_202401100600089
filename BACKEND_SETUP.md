# Backend & AI Engine Setup Guide

This project uses a **Python FastAPI** backend (`src/backend`), a **Cohere LLM + deterministic speech/ATS engine** (`src/ai_engine`), **MongoDB** for persistent storage, and **Redis** for fast query caching and live session state.

---

## 1. Prerequisites

1. **Python 3.11+** (`python --version`)
2. **MongoDB** (local Community Server on `mongodb://localhost:27017` or a free **MongoDB Atlas** cluster)
3. **Redis** (local Redis/Memurai on `redis://localhost:6379/0` or **Upstash / Redis Cloud**)
4. **Cohere API Key** from [dashboard.cohere.com/api-keys](https://dashboard.cohere.com/api-keys)

---

## 2. Configure Environment Variables

Copy the example file and fill in your credentials:

```bash
cp src/backend/.env.example src/backend/.env
```

On Windows PowerShell:

```powershell
Copy-Item src\backend\.env.example src\backend\.env
```

Required values in `src/backend/.env`:

| Variable | Description | Example |
| :--- | :--- | :--- |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017` |
| `MONGODB_DB_NAME` | Database name | `interviewai` |
| `REDIS_URL` | Redis connection URL | `redis://localhost:6379/0` |
| `COHERE_API_KEY` | Cohere API key for LLM calls | `your-cohere-api-key` |
| `COHERE_MODEL` | Cohere chat model | `command-a-03-2025` |
| `JWT_SECRET_KEY` | Random secret for JWT signing | Generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `CORS_ORIGINS` | Allowed frontend origins | `http://localhost:3000` |

Also copy the frontend env file:

```powershell
Copy-Item src\frontend\.env.example src\frontend\.env.local
```

---

## 3. Install Python Dependencies & Run Backend

```bash
cd src/backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows PowerShell**: `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux**: `source .venv/bin/activate`

Install packages and start the API server:

```bash
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Verify the server is healthy:
- Health endpoint: `http://localhost:8000/health` (checks MongoDB, Redis, and Cohere key configuration)
- Interactive Swagger docs: `http://localhost:8000/docs`

---

## 4. API Endpoints Overview

| Area | Endpoint | Storage / AI |
| :--- | :--- | :--- |
| **Auth** | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` | MongoDB `users` + JWT |
| **Dashboard** | `GET /api/dashboard/overview` | Redis cache + MongoDB aggregation |
| **Live Interview** | `POST /api/interviews/start`, `POST /api/interviews/{id}/answer`, `POST /api/interviews/{id}/complete` | Cohere LLM + Deterministic WPM/Filler metrics + Redis live state + MongoDB |
| **History & Reports** | `GET /api/interviews`, `GET /api/interviews/{id}`, `DELETE /api/interviews/{id}` | MongoDB + Redis report cache |
| **Resume Analyzer** | `POST /api/resume/analyze`, `GET /api/resume/latest` | `pypdf`/`python-docx` + Cohere ATS & Skill-Gap + Redis hash cache + MongoDB |
| **Analytics** | `GET /api/analytics?period=weekly\|monthly` | MongoDB aggregation + Redis cache |
| **Settings** | `GET /api/settings`, `PUT /api/settings` | MongoDB `users.settings` |
