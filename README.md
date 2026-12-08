# JARVIS 5.0

A personal AI command center built from a clean FastAPI + React foundation, reusing the provider strategy, study-assistant workflows and visual direction of JARVIS 4.0. The JARVIS 4.0 repository is not modified.

## Features

- **AI chat:** Gemini API or a local Ollama model, selectable through environment variables.
- **Conversation history:** recent user/assistant messages stored in a local SQLite database.
- **Voice:** browser speech recognition for input and optional browser speech synthesis for replies (browser support varies).
- **PDF Study / RAG:** page-aware overlapping chunks, lexical retrieval by default, optional Gemini embeddings + Qdrant semantic retrieval, page-grounded answers, document search and deletion.
- **Notes:** create, edit and delete saved revision notes.
- **Study Planner:** manage subjects, exam dates and tasks; generate an exam-urgency and workload-weighted 7-day plan; save daily study preferences and a focus subject.
- **Flashcards:** generate cards from a topic or uploaded PDF, track review counts, and delete cards.
- **Agent Mode and tools:** bounded read-only planning with an allowlist for study summaries, progress, dashboard, daily briefing, focus recommendations, weekly review, notes, time and safe calculator. It cannot execute shell commands, write files, or browse arbitrary URLs.
- **Analytics:** log study sessions, view a seven-day activity history, active days, streaks and task completion.
- **Specialist routing:** study, PDF, quiz, planner, coding, tools and general-purpose response strategies.
- **Responsive command center:** desktop and mobile layouts.

## Architecture

```text
JARVIS-5.0/
├── backend/
│   ├── app/
│   │   ├── config.py       # environment configuration
│   │   ├── engine.py       # Gemini / Ollama provider
│   │   ├── health.py       # liveness and readiness
│   │   └── main.py         # API routes and SQLite persistence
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
- A Gemini API key **or** a locally running Ollama installation and model.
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
```

Open `backend/.env` and add your Gemini key:

```dotenv
AI_ENGINE=gemini
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-2.0-flash
```

Keep the key private. Never commit `.env` or paste the key into GitHub issues.

Run tests and start the API:

```powershell
pytest -q
uvicorn app.main:app --reload
```

API docs: http://127.0.0.1:8000/docs

### 2. Frontend (second terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

## Use local Ollama instead of Gemini

Install and start Ollama separately, pull a model, then set these values in `backend/.env`:

```dotenv
AI_ENGINE=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
```

Example model download command (run in a separate terminal):

```powershell
ollama pull llama3.2
```

Gemini is usually easier to run on a low-resource laptop; local model performance depends on your computer.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness check |
| GET | `/api/health/ready` | Provider readiness |
| GET | `/api/status` | Runtime and feature status |\n| POST | `/api/auth/register` | Create an account and migrate the existing local workspace to the first account |\n| POST | `/api/auth/login` | Sign in and receive a JWT bearer token |\n| GET | `/api/auth/me` | Read the signed-in account |
| POST | `/api/chat` | AI chat, summaries, notes and quizzes |
| GET / DELETE | `/api/chat/history` | Read or clear conversation history (New conversation asks before clearing) |
| GET / POST | `/api/notes` | List or create notes |
| PATCH / DELETE | `/api/notes/{id}` | Edit or delete a note |
| GET / POST | `/api/subjects` | List or create subjects |
| DELETE | `/api/subjects/{id}` | Delete a subject |
| GET / POST | `/api/tasks` | List or create tasks |
| PATCH / DELETE | `/api/tasks/{id}` | Complete or delete a task |
| POST | `/api/study/plan` | Generate a study plan |
| POST | `/api/pdf/extract` | Extract text from a PDF |\n| DELETE | `/api/pdf/{document_id}` | Delete an uploaded PDF and its extracted local text |
| GET | `/api/flashcards` | List saved flashcards |
| POST | `/api/flashcards/generate` | Generate flashcards |
| POST | `/api/agent/run` | Run bounded read-only agent tools |\n| GET / POST | `/api/tools` and `/api/tools/execute` | List and run safe registered tools |\n| GET / PATCH | `/api/preferences` | Read or save study preferences |\n| POST | `/api/analytics/event` | Record a study session |\n| GET | `/api/analytics/daily` and `/api/analytics/summary` | Read study analytics |\n| GET | `/api/documents` and `/api/documents/{id}/search` | List and search uploaded documents |\n| POST / DELETE | `/api/flashcards/{id}/review` and `/api/flashcards/{id}` | Track review or delete a card |

## Data and privacy

- SQLite data is stored in `backend/data/` (`jarvis.db` for development, `auth.sqlite3` for accounts, and one `user_<id>.db` per signed-in account); this folder is ignored by Git.
- The app is currently designed as a **single-user local application**. There is no account system or per-user isolation.
- Do not expose this backend publicly as-is. Add authentication, rate limiting, request controls and a production database before multi-user or public deployment.
- PDF text is stored locally in SQLite. Delete the local database file if you want to clear all locally stored application data (stop the backend first).
- Real API keys belong only in `backend/.env`. The health endpoints never return credentials.
- The liveness endpoint deliberately does not depend on the AI provider or database.

## Known limitations

- PDF extraction reads selectable text; scanned image PDFs need OCR, which is not included.
- PDF processing is capped at 15 MB and 200 pages; extracted context is capped to a safe size.
- Browser voice features depend on Chrome/Edge and browser microphone permissions.
- The planner weights exam urgency and requested workload; it is not a full calendar optimizer with availability constraints.
- Flashcard generation requires a working AI provider.
- Semantic PDF retrieval is optional and requires Gemini embeddings plus Qdrant Cloud configuration. Without those settings, page-aware lexical retrieval remains available.
- Agent Mode is deliberately restricted and does not autonomously use the shell, filesystem, network, email or external services.
- SQLite is suitable for local use. A hosted multi-user deployment needs a persistent managed database and authentication.

## CI

GitHub Actions runs backend tests and a frontend production build for pushes and pull requests to `main`. A green workflow is evidence of those checks only; it does not prove the app has been tested on your machine or deployed.

## Credits and migration

JARVIS 5.0 now ports and adapts the JARVIS 4.0 specialist agents, read-only Agent Mode, safe tool registry, page-aware RAG, optional Gemini/Qdrant vector store, weighted planner and study analytics. The React command center remains the 5.0 implementation. The JARVIS 4.0 repository remains separate and unchanged. Authentication and per-user isolation are adapted from JARVIS 4.0's Argon2/JWT approach using separate SQLite workspaces in 5.0. The JARVIS 4.0 repository remains separate and unchanged.
