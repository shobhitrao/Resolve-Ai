import time
from fastapi.testclient import TestClient
from app.core.config import get_settings
from app.core.security import sign_internal_payload
from app.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "resolveai-ai-engine"
    assert payload["qdrantMode"] == "embedded"


def test_agent_registry_rejects_unsigned_requests() -> None:
    response = client.get("/api/v1/agents/registry")
    assert response.status_code == 401


def test_agent_registry_accepts_signed_requests() -> None:
    ts = str(int(time.time()))
    sig = sign_internal_payload(get_settings().ai_internal_secret, ts, b"")
    response = client.get(
        "/api/v1/agents/registry",
        headers={"X-ResolveAI-Timestamp": ts, "X-ResolveAI-Signature": sig},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["orchestrator"] == "master_agent"
    assert data["verifier"] == "verifier_agent"
    assert len(data["agents"]) == 9
