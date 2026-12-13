import os
import sys
import tempfile
from pathlib import Path

# Point DATABASE_URL to an isolated temporary SQLite file before importing app modules
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["OPENAI_API_KEY"] = "your_placeholder_key"
os.environ.pop("GROQ_API_KEY", None)
os.environ.pop("GEMINI_API_KEY", None)

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402
from main import app  # noqa: E402
from core.database import init_db  # noqa: E402

init_db()
client = TestClient(app)


def test_root_and_health():
    res_root = client.get("/")
    assert res_root.status_code == 200
    assert res_root.json()["health"] == "/health"

    res_health = client.get("/health")
    assert res_health.status_code == 200
    body = res_health.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["ai_provider"] == "mock"

    res_api_health = client.get("/api/health")
    assert res_api_health.status_code == 200
    assert res_api_health.json()["status"] == "ok"


def test_generate_schema_validation_and_persistence():
    # Too short prompt
    bad = client.post("/api/generate-schema", json={"prompt": "hi", "dialect": "postgresql"})
    assert bad.status_code == 200
    assert bad.json()["success"] is False

    # Valid prompt with X-User-Email persists to DB
    headers = {"X-User-Email": "architect@example.com"}
    res = client.post(
        "/api/generate-schema",
        headers=headers,
        json={
            "prompt": "Build a multi-tenant e-commerce platform with products, orders, and payments",
            "dialect": "postgresql",
            "complexityLevel": "standard",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert len(data["schema"]["tables"]) >= 4
    assert isinstance(data.get("agentTrace"), list)
    assert len(data["agentTrace"]) >= 3
    assert data["agentTrace"][0]["agentName"] == "Query Decomposer Agent"

    # List schemas requires header
    assert client.get("/api/schemas").status_code == 401

    listed = client.get("/api/schemas", headers=headers)
    assert listed.status_code == 200
    items = listed.json()
    assert len(items) >= 1
    schema_id = items[0]["id"]

    # Ownership check
    forbidden = client.get(f"/api/schemas/{schema_id}", headers={"X-User-Email": "other@example.com"})
    assert forbidden.status_code == 403

    fetched = client.get(f"/api/schemas/{schema_id}", headers=headers)
    assert fetched.status_code == 200
    assert fetched.json()["dialect"] == "postgresql"

    # Refine endpoint works cleanly
    refine_res = client.post(
        "/api/refine-schema",
        headers=headers,
        json={
            "schema": data["schema"],
            "refinementPrompt": "Add an audit_logs table",
        },
    )
    assert refine_res.status_code == 200
    assert refine_res.json()["success"] is True

    # Delete schema
    del_res = client.delete(f"/api/schemas/{schema_id}", headers=headers)
    assert del_res.status_code == 200
    assert client.get(f"/api/schemas/{schema_id}", headers=headers).status_code == 404


def test_customer_subscription_payment_flow():
    cust = client.post("/api/customers", json={"name": "Acme Corp", "email": "billing@acme.test"})
    assert cust.status_code == 200
    cust_id = cust.json()["id"]

    sub = client.post("/api/subscriptions", json={"customer_id": cust_id, "is_active": True})
    assert sub.status_code == 200
    sub_id = sub.json()["id"]

    pay = client.post("/api/payments", json={"subscription_id": sub_id, "amount": 99.5})
    assert pay.status_code == 200
    assert pay.json()["amount"] == 99.5

    profile = client.get(f"/api/customers/{cust_id}/profile")
    assert profile.status_code == 200
    assert profile.json()["customer"]["name"] == "Acme Corp"
    assert len(profile.json()["subscriptions"]) == 1
