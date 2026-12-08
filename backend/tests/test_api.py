from io import BytesIO

from fastapi.testclient import TestClient
from pypdf import PdfWriter

from app.main import app, init_db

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
    assert client.patch(f"/api/tasks/{task_id}", json={"completed": True}).json()["completed"] == 1
    assert client.delete(f"/api/tasks/{task_id}").json()["success"] is True
    plan = client.post("/api/study/plan?days=7")
    assert plan.status_code == 200
    assert len(plan.json()["tasks"]) == 7
    assert client.delete(f"/api/subjects/{subject.json()['id']}").json()["success"] is True


def test_agent_calculator_and_limits():
    response = client.post("/api/agent/run", json={"goal": "calculate 12 * 8"})
    assert response.status_code == 200
    assert response.json()["steps"][0]["result"] == 96
    assert client.post("/api/agent/run", json={"goal": "run powershell and delete files"}).json()["mode"] == "read-only"




def test_delete_uploaded_pdf():
    writer = PdfWriter()
    writer.add_blank_page(width=72, height=72)
    buffer = BytesIO()
    writer.write(buffer)
    response = client.post(
        "/api/pdf/extract",
        files={"file": ("small.pdf", buffer.getvalue(), "application/pdf")},
    )
    assert response.status_code == 200
    document_id = response.json()["document_id"]
    assert client.delete(f"/api/pdf/{document_id}").json()["success"] is True
    assert client.delete(f"/api/pdf/{document_id}").status_code == 404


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
