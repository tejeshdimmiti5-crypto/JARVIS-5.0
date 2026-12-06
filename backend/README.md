# JARVIS 5.0 Backend

See the repository [README](../../README.md) for the full setup guide.

Quick start (PowerShell, from this directory):

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
# Add GEMINI_API_KEY to .env, or configure Ollama.
pytest -q
uvicorn app.main:app --reload
```

The SQLite database is created at `backend/data/jarvis.db` on first startup. This is a local, single-user application, not a public multi-user service.
