# JARVIS 5.0

A personal AI command center built from a clean FastAPI + React foundation, reusing the provider strategy, study-assistant workflows and visual direction of JARVIS 4.0. The JARVIS 4.0 repository is not modified.

## Features

- **AI chat:** Gemini API or a local Ollama model, selectable through environment variables.
- **Conversation history:** recent user/assistant messages stored in a local SQLite database.
- **Voice:** browser speech recognition for input and optional browser speech synthesis for replies (browser support varies).
- **PDF Study:** extract text from text-based PDFs (15 MB maximum, up to 200 pages), ask questions grounded in the uploaded document, and delete uploaded documents when finished.
- **Notes:** create, edit and delete saved revision notes.
- **Study Planner:** manage subjects, exam dates and study tasks; generate a simple 7-day subject rotation.
- **Flashcards:** generate cards from a topic or the currently uploaded PDF and review saved cards.
- **Agent Mode:** a small, read-only allowlist (calculator and study dashboard). It cannot execute shell commands, write files, or browse arbitrary URLs.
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
| GET | `/api/status` | Runtime and feature status |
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
| POST | `/api/agent/run` | Run read-only agent tools |

## Data and privacy

- SQLite data is stored in `backend/data/jarvis.db`; this folder is ignored by Git.
- The app is currently designed as a **single-user local application**. There is no account system or per-user isolation.
- Do not expose this backend publicly as-is. Add authentication, rate limiting, request controls and a production database before multi-user or public deployment.
- PDF text is stored locally in SQLite. Delete the local database file if you want to clear all locally stored application data (stop the backend first).
- Real API keys belong only in `backend/.env`. The health endpoints never return credentials.
- The liveness endpoint deliberately does not depend on the AI provider or database.

## Known limitations

- PDF extraction reads selectable text; scanned image PDFs need OCR, which is not included.
- PDF processing is capped at 15 MB and 200 pages; extracted context is capped to a safe size.
- Browser voice features depend on Chrome/Edge and browser microphone permissions.
- The planner creates a simple subject rotation, not an optimized calendar with availability constraints.
- Flashcard generation requires a working AI provider.
- Agent Mode is deliberately restricted and does not autonomously use the shell, filesystem, network, email or external services.
- SQLite is suitable for local use. A hosted multi-user deployment needs a persistent managed database and authentication.

## CI

GitHub Actions runs backend tests and a frontend production build for pushes and pull requests to `main`. A green workflow is evidence of those checks only; it does not prove the app has been tested on your machine or deployed.

## Credits and migration

JARVIS 5.0 adapts ideas from the previous JARVIS 4.0 assistant: provider selection, study-first prompts, document workflows and the command-center visual direction. The old repository remains separate and unchanged.
