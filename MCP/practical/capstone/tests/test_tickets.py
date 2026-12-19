from fastapi.testclient import TestClient

from services.tickets.main import app


def test_health():
    c = TestClient(app)
    r = c.get("/health")
    assert r.status_code == 200
    assert r.json()["service"] == "tickets"


def test_search_sso():
    c = TestClient(app)
    r = c.get("/tickets", params={"q": "SSO"})
    assert r.status_code == 200
    data = r.json()
    assert any("SSO" in t["title"] for t in data)


def test_create_ticket():
    c = TestClient(app)
    r = c.post("/tickets", json={"title": "Test", "body": "from pytest"})
    assert r.status_code == 201
    assert r.json()["status"] == "open"