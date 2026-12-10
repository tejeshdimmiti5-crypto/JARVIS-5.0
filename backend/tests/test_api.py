from io import BytesIO

from fastapi.testclient import TestClient
from pypdf import PdfWriter

from app.main import app, connect, init_db

client = TestClient(app)


def setup_module():
    init_db()


def test_root_and_health():
    assert client.get("/").status_code == 200
    assert client.get("/api/health").json()["status"] == "ok"


def test_notes_crud():
    created = client.post("/api/notes", json={"title": "Test", "content": "Revision content"})
    assert created.status_code == 200
    note_id = created.json()["id"]
    assert client.get("/api/notes").json()[0]["title"] == "Test"
    assert client.patch(f"/api/notes/{note_id}", json={"title": "Updated", "content": "Changed"}).status_code == 200
    assert client.delete(f"/api/notes/{note_id}").json()["success"] is True


def test_subject_and_task():
    subject = client.post("/api/subjects", json={"name": "Cryptography", "daily_minutes": 60})
    assert subject.status_code == 200
    task = client.post("/api/tasks", json={"title": "Revise RSA", "subject": "Cryptography", "minutes": 30})
    assert task.status_code == 200
    task_id = task.json()["id"]
    assert client.get("/api/study/tasks").status_code == 200
    assert client.patch(f"/api/study/tasks/{task_id}", json={"completed": True}).json()["completed"] == 1
    assert client.delete(f"/api/tasks/{task_id}").json()["success"] is True
    plan = client.post("/api/study/plan?days=7")
    assert plan.status_code == 200
    assert len(plan.json()["tasks"]) == 7
    assert client.delete(f"/api/subjects/{subject.json()['id']}").json()["success"] is True


def test_agent_calculator_and_limits(monkeypatch):
    monkeypatch.setattr("app.agent_mode.selected_engine", lambda: "offline")
    response = client.post("/api/agent/run", json={"goal": "calculate 12 * 8"})
    assert response.status_code == 200
    assert response.json()["steps"][0]["result"]["result"] == 96
    assert client.post("/api/agent/run", json={"goal": "run powershell and delete files"}).json()["mode"] == "read-only"




def test_delete_uploaded_pdf():
    with connect() as db:
        db.execute(
            "INSERT INTO documents(id,filename,text,pages,created_at) VALUES(?,?,?,?,?)",
            ("test-document", "small.pdf", "sample text", 1, "2026-01-01T00:00:00+00:00"),
        )
    assert client.delete("/api/pdf/test-document").json()["success"] is True
    assert client.delete("/api/pdf/test-document").status_code == 404


def test_pdf_page_limit():
    writer = PdfWriter()
    for _ in range(201):
        writer.add_blank_page(width=72, height=72)
    buffer = BytesIO()
    writer.write(buffer)
    response = client.post(
        "/api/pdf/extract",
        files={"file": ("too-many-pages.pdf", buffer.getvalue(), "application/pdf")},
    )
    assert response.status_code == 413


def test_jarvis_40_tools_and_rag_are_integrated():
    catalog = client.get("/api/tools")
    assert catalog.status_code == 200
    names = {item["name"] for item in catalog.json()}
    assert {"calculator", "daily_briefing", "weekly_review", "study_dashboard"} <= names
    result = client.post("/api/tools/execute", json={"name": "calculator", "arguments": {"expression": "7 * 9"}})
    assert result.status_code == 200
    assert result.json()["result"]["result"] == 63

    from app.rag import chunk_document, lexical_retrieve
    chunks = chunk_document("PAGE 1\\nRSA uses public and private keys.\\n\\nPAGE 2\\nAES is a symmetric cipher.")
    matches = lexical_retrieve("RSA public private keys", chunks)
    assert matches and matches[0].page == 1


def test_study_analytics_and_flashcard_review():
    event = client.post("/api/analytics/event", json={"event_type": "revision", "minutes": 25})
    assert event.status_code == 200
    daily = client.get("/api/analytics/daily?days=7")
    assert daily.status_code == 200
    assert daily.json()["total_minutes"] >= 25

    with connect() as db:
        cur = db.execute("INSERT INTO flashcards(question,answer,created_at) VALUES(?,?,?)",
                         ("What is AES?", "A symmetric cipher.", "2026-01-01T00:00:00+00:00"))
        card_id = cur.lastrowid
    assert client.post(f"/api/flashcards/{card_id}/review").json()["success"] is True
    card = next(card for card in client.get("/api/flashcards").json() if card["id"] == card_id)
    assert card["review_count"] == 1
    assert client.delete(f"/api/flashcards/{card_id}").json()["success"] is True


def test_study_preferences():
    initial = client.get("/api/preferences")
    assert initial.status_code == 200
    saved = client.patch("/api/preferences", json={"daily_minutes": 150, "focus_subject": "Cryptography"})
    assert saved.status_code == 200
    assert saved.json()["daily_minutes"] == 150
    assert saved.json()["focus_subject"] == "Cryptography"
    assert client.patch("/api/preferences", json={"daily_minutes": 5}).status_code == 400


def test_auth_accounts_are_isolated():
    import uuid
    suffix = uuid.uuid4().hex[:10]
    email_one = f"one-{suffix}@example.test"
    email_two = f"two-{suffix}@example.test"
    password = "SecureTestPass123!"
    first = client.post("/api/auth/register", json={"email": email_one, "password": password})
    assert first.status_code == 200
    token_one = first.json()["access_token"]
    note = client.post("/api/notes", headers={"Authorization": f"Bearer {token_one}"},
                       json={"title": "Private account note", "content": "Only account one"})
    assert note.status_code == 200
    second = client.post("/api/auth/register", json={"email": email_two, "password": password})
    assert second.status_code == 200
    token_two = second.json()["access_token"]
    other_notes = client.get("/api/notes", headers={"Authorization": f"Bearer {token_two}"})
    assert other_notes.status_code == 200
    assert all(item["title"] != "Private account note" for item in other_notes.json())
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_one}"}).json()["email"] == email_one
    assert client.post("/api/auth/login", json={"email": email_one, "password": password}).status_code == 200
    assert client.post("/api/auth/login", json={"email": email_one, "password": "wrongpass"}).status_code == 401


def test_chat_uses_relevant_pdf_pages(monkeypatch):
    with connect() as db:
        db.execute("INSERT INTO documents(id,filename,text,pages,created_at) VALUES(?,?,?,?,?)",
                   ("rag-test-doc", "cryptography.pdf",
                    "PAGE 1\nRSA uses public and private keys.\n\nPAGE 2\nAES is a symmetric block cipher.",
                    2, "2026-12-08T00:00:00+00:00"))
    captured = {}
    async def fake_generate(prompt):
        captured["prompt"] = prompt
        return "Grounded test answer.", "mock-model"
    monkeypatch.setattr("app.main.generate_text", fake_generate)
    async def unavailable_semantic_search(*args, **kwargs):
        raise RuntimeError("Qdrant is offline")
    monkeypatch.setattr("app.main.semantic_search", unavailable_semantic_search)
    response = client.post("/api/chat", json={"question": "Explain RSA public and private keys", "document_id": "rag-test-doc"})
    assert response.status_code == 200
    assert "Grounded test answer." == response.json()["answer"]
    assert "[Page 1]" in captured["prompt"]
    assert "RSA uses public and private keys" in captured["prompt"]
    assert "AES is a symmetric block cipher" not in captured["prompt"]



def test_quiz_mode_builds_five_question_exam_prompt(monkeypatch):
    captured = {}
    async def fake_generate(prompt):
        captured["prompt"] = prompt
        return "1. Sample MCQ\\nA) One\\nB) Two\\nC) Three\\nD) Four\\nAnswer: B", "mock-model"
    monkeypatch.setattr("app.main.generate_text", fake_generate)
    response = client.post("/api/chat", json={"question": "Create a quiz about RSA", "task": "quiz"})
    assert response.status_code == 200
    assert "Sample MCQ" in response.json()["answer"]
    assert "Create exactly five MCQs" in captured["prompt"]

def test_production_api_requires_bearer_token(monkeypatch):
    from types import SimpleNamespace
    monkeypatch.setattr("app.main.settings", SimpleNamespace(environment="production"))
    response = client.get("/api/notes")
    assert response.status_code == 401

def test_api_responses_disable_caching_and_set_security_headers():
    response = client.get("/api/notes")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["pragma"] == "no-cache"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"

