# JARVIS 5.0

A new version of the personal AI assistant, reusing proven ideas and features from JARVIS 4.0 while separating services and removing fragile deployment assumptions.

## Current status

**Stage 1 — FastAPI foundation**

- FastAPI application and CORS configuration
- Environment-based settings
- Independent liveness and readiness endpoints
- Health responses never return API credentials
- Basic automated tests

## Repository layout

    JARVIS-5.0/
    ├── backend/
    │   ├── app/
    │   │   ├── __init__.py
    │   │   ├── config.py
    │   │   ├── health.py
    │   │   └── main.py
    │   ├── tests/
    │   │   └── test_health.py
    │   ├── .env.example
    │   └── requirements.txt
    ├── .gitignore
    └── README.md

## Run locally (Windows PowerShell)

From the repository root:

    cd backend
    python -m venv .venv
    .\.venv\Scripts\Activate.ps1
    python -m pip install -r requirements.txt
    Copy-Item .env.example .env
    pytest
    uvicorn app.main:app --reload

Open http://127.0.0.1:8000/ and http://127.0.0.1:8000/api/health.
Interactive API docs: http://127.0.0.1:8000/docs

## Security

- Put real credentials only in backend/.env.
- Never commit .env or paste API keys into chat.
- .env.example contains placeholders only.
- The liveness endpoint does not require a database or AI provider. A future database outage must not make the process appear dead.

## Reuse plan from JARVIS 4.0

We will port and adapt the existing AI engine, chat, agent tools, RAG/document processing, and frontend in separate tested steps. Database access will be isolated and optional for basic health checks. The old JARVIS 4.0 repository remains unchanged.

## Roadmap

1. Backend foundation (current)
2. Gemini/Ollama provider and chat endpoint
3. Reuse and adapt the JARVIS 4.0 React interface
4. Voice and persistent conversation memory
5. PDF/RAG, study tools, and Agent Mode
6. Security, testing, and deployment
