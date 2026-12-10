# JARVIS 5.0

JARVIS 5.0 is a React + FastAPI personal AI command center. It keeps the JARVIS 5.0 HUD and local-first foundation while adapting the working AI, study, retrieval, tool, agent and authentication capabilities from JARVIS 4.0. The JARVIS 4.0 repository is preserved and is not modified.

## Features

- **AI chat:** Gemini API or local Ollama, with an explicit offline fallback.
- **Specialist routing:** study, PDF, quiz, planner, coding, tools and general agents.
- **Conversation history:** SQLite-backed chat history and new-conversation reset.
- **Dedicated Quiz Me workspace:** Generate five exam-style MCQs with four options, answers and explanations; optionally ground questions in an uploaded PDF.
- **Voice commands:** Navigate to chat, PDF study, notes, quizzes, planner, flashcards, Agent Mode and progress using spoken commands; request a daily briefing.
- **Voice:** browser speech recognition and optional speech synthesis.
- **PDF study / RAG:** text extraction, page-aware overlapping chunks, lexical retrieval by default, optional Gemini embeddings + Qdrant semantic retrieval, document search, page-grounded chat and deletion.
- **Authentication:** email/password registration and login, Argon2 password hashing, expiring JWT bearer tokens, and isolated SQLite workspaces per account.
- **Notes and study planner:** CRUD notes, subjects, exam dates and tasks; urgency/workload-weighted study plans and saved focus preferences.
- **Flashcards:** AI generation, review-count tracking and deletion.
- **Agent Mode:** bounded read-only plans using registered tools for study summaries, dashboard, daily briefing, focus recommendations, weekly review, notes, time and calculator. No shell, file-write or arbitrary-URL tools.
- **Analytics:** record study sessions and view activity, streaks, active days and task completion.
- **Responsive HUD:** desktop and mobile layouts.

## Architecture

```text
JARVIS-5.0/
├── backend/
│   ├── app/
│   │   ├── auth.py          # Argon2 password hashing and JWT
│   │   ├── config.py        # environment configuration
│   │   ├── engine.py        # Gemini / Ollama provider
│   │   ├── agents.py        # specialist routing
│   │   ├── agent_mode.py    # bounded read-only agent
│   │   ├── tools.py         # safe tool registry
│   │   ├── rag.py           # page-aware chunks and lexical retrieval
│   │   ├── vector_store.py  # optional Gemini + Qdrant semantic retrieval
│   │   ├── study.py         # weighted study planner
│   │   ├── health.py        # health endpoints
│   │   └── main.py          # API, migrations and SQLite workspaces
│   ├── tests/
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/main.jsx
│   ├── src/styles.css
│   ├── index.html
│   └── package.json
└── .github/workflows/ci.yml
```

## Requirements

- Python 3.11 or 3.12 recommended.
- Node.js 20 or 22 recommended.
- Gemini API key or a locally running Ollama model for AI-generated answers.
- Git.

## Run on Windows (PowerShell)

Open two PowerShell terminals from the repository root.

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
Copy-Item .env.example .env
pytest -q
uvicorn app.main:app --reload
```

For Gemini, edit `backend/.env`:

```dotenv
AI_ENGINE=gemini
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-2.0-flash
```

For local Ollama instead:

```dotenv
AI_ENGINE=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
```

### 2. Frontend

In a second PowerShell terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173). API documentation is at http://127.0.0.1:8000/docs.

## Authentication and data

- In development, requests without a token use the local workspace in `backend/data/jarvis.db`.
- Register or sign in from the **System Status** page. The browser stores the JWT and sends it with API requests.
- Each account gets a separate `backend/data/user_<id>.db` workspace. The first account registered on an existing installation receives a one-time copy of the pre-existing local workspace; later accounts start with isolated data.
- The account database is `backend/data/auth.sqlite3`. All data files are ignored by Git.
- Set `ENVIRONMENT=production` and a random `JWT_SECRET` of at least 32 characters before a production deployment. Production API routes reject requests without a valid bearer token.
- Authentication is implemented, but rate limiting, password recovery, account deletion workflows and managed persistent database operations still need production hardening. Do not expose this as a public multi-user service until those controls are in place.

## Optional semantic PDF search

Lexical page-aware retrieval works without a vector service. To enable semantic retrieval, configure all of the following in `backend/.env`:

```dotenv
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
QDRANT_URL=YOUR_QDRANT_CLOUD_URL
QDRANT_API_KEY=YOUR_QDRANT_API_KEY
QDRANT_COLLECTION=jarvis_documents
```

If Qdrant or embedding configuration is unavailable, JARVIS falls back to lexical retrieval. Semantic indexing errors do not prevent PDF text extraction.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness |
| GET | `/api/health/ready` | Readiness |
| GET | `/api/status` | Provider, storage and feature status |
| POST | `/api/auth/register` | Register and receive a token |
| POST | `/api/auth/login` | Sign in and receive a token |
| GET | `/api/auth/me` | Current account |
| POST | `/api/chat` | Chat, summaries, notes, quizzes and PDF-grounded answers |
| GET / DELETE | `/api/chat/history` | Read or clear chat history |
| GET / POST | `/api/notes` | List or create notes |
| PATCH / DELETE | `/api/notes/{id}` | Edit or delete a note |
| GET / POST | `/api/subjects` | List or create subjects |
| DELETE | `/api/subjects/{id}` | Delete a subject |
| GET / POST | `/api/tasks` | List or create tasks |
| PATCH / DELETE | `/api/tasks/{id}` | Complete or delete a task |
| POST | `/api/study/plan` | Generate a weighted study plan |
| POST / DELETE | `/api/pdf/extract`, `/api/pdf/{document_id}` | Upload/extract or delete a PDF |
| GET | `/api/documents` | List uploaded documents |
| GET | `/api/documents/{id}/search` | Search a document |
| GET / POST | `/api/flashcards`, `/api/flashcards/generate` | List or generate flashcards |
| POST / DELETE | `/api/flashcards/{id}/review`, `/api/flashcards/{id}` | Review or delete a flashcard |
| POST | `/api/agent/run` | Run bounded read-only Agent Mode |
| GET / POST | `/api/tools`, `/api/tools/execute` | List or execute registered safe tools |
| GET / PATCH | `/api/preferences` | Read or save study preferences |
| POST | `/api/analytics/event` | Record a study session |
| GET | `/api/analytics/daily`, `/api/analytics/summary` | Read study analytics |

## Known limitations

- PDF extraction handles selectable text only; scanned PDFs require OCR.
- PDF upload is limited to 15 MB and 200 pages; extracted context is capped.
- Browser voice features depend on Chrome/Edge support and microphone permissions.
- Semantic search is optional and requires Gemini embeddings plus Qdrant; lexical retrieval is the default fallback.
- The planner is exam-urgency/workload weighted, not a full calendar optimizer.
- Agent Mode is intentionally read-only and bounded.
- CI runs backend tests and a frontend production build on both Ubuntu and Windows GitHub-hosted runners. This improves Windows compatibility coverage but does not replace testing on your own machine or verify a deployment.

## JARVIS 4.0 migration

JARVIS 5.0 adapts the 4.0 provider approach, specialist agents, safe tool registry, Agent Mode, page-aware RAG, optional vector store, weighted planner, study analytics, Argon2/JWT authentication and per-account data isolation. The 5.0 frontend retains its own command-center implementation. The original JARVIS 4.0 repository remains unchanged.

## Deploy to Render

The repository includes a `render.yaml` Blueprint for the API and frontend.

1. In Render, create a new **Blueprint** from this repository and apply the blueprint.
2. In the `jarvis-5-api` service, set `GEMINI_API_KEY` to your Gemini key. Set `ALLOWED_ORIGINS` to the exact deployed frontend origin (for example, `https://your-frontend.onrender.com`; no trailing slash).
3. In the `jarvis-5-web` static site, set `VITE_API_URL` to the API origin (for example, `https://your-api.onrender.com`; no trailing slash), then trigger a new deploy.
4. Keep the API disk mounted at `/var/data`. The app stores its authentication database and each user's SQLite workspace under `JARVIS_DATA_DIR`; never remove or replace this disk if you need to retain user data.
5. Add `QDRANT_URL` and `QDRANT_API_KEY` to the API only if you want semantic PDF search. Without them, page-aware lexical retrieval remains available.
6. Confirm `/api/health` returns `status: ok`, then register a test account and verify notes and a PDF remain after an API redeploy.

**Deployment notes:** Render persistent disks are required for SQLite data to survive service replacement; they constrain the service to a single instance. The Blueprint creates a 1 GB disk, which may incur a Render charge. The frontend's `VITE_API_URL` is embedded at build time, so redeploy the static site after changing it. Never commit API keys or JWT secrets.
