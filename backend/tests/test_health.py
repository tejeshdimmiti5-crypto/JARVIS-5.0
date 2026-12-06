from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["service"] == "JARVIS 5.0 API"


def test_health_endpoint_does_not_expose_secrets():
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "GEMINI_API_KEY" not in str(body)
    assert "api_key" not in str(body).lower()


def test_readiness_endpoint_is_available():
    response = client.get("/api/health/ready")
    assert response.status_code == 200
    assert response.json()["status"] in {"ready", "degraded"}
