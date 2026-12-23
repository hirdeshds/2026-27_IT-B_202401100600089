# 5. Deployment & Environment Setup Guide

For full step-by-step backend, MongoDB, Redis, and Cohere API setup instructions, see [BACKEND_SETUP.md](../BACKEND_SETUP.md).

## Quick Start Summary

### Frontend (`src/frontend`)
```bash
cd src/frontend
npm install
npm run dev
```
Runs on `http://localhost:3000`.

### Backend & AI Engine (`src/backend` + `src/ai_engine`)
```bash
cd src/backend
python -m venv .venv
# Activate .venv, then:
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
Runs on `http://localhost:8000` (Swagger UI at `/docs`, health check at `/health`).
