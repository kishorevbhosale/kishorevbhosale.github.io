from fastapi.testclient import TestClient

from services.rag.app import app
from services.rag.rag import ABSTAIN, Index, answer, keyword_unanswerable


def test_index_has_chunks():
    idx = Index()
    assert len(idx.chunks) >= 4


def test_retrieve_err_4031():
    idx = Index()
    top = idx.rerank("What does ERR-4031 mean?", idx.hybrid("What does ERR-4031 mean?"))
    assert any("ERR-4031" in c["text"] or "4031" in c["text"] for c in top)


def test_ask_err_code_offline():
    idx = Index()
    out = answer(idx, "What does ERR-4031 mean?")
    assert "4031" in out["answer"] or "ERR" in out["answer"]
    assert out.get("mode") == "extractive"


def test_unanswerable_ceo():
    idx = Index()
    top = idx.rerank("CEO home address", idx.hybrid("CEO home address"))
    assert keyword_unanswerable("What is the CEO home address?", top)


def test_rag_health():
    c = TestClient(app)
    r = c.get("/health")
    assert r.status_code == 200
    assert r.json()["chunks"] >= 4


def test_rag_ask_endpoint():
    c = TestClient(app)
    r = c.post("/ask", json={"question": "How long is the refund window for defective items?"})
    assert r.status_code == 200
    body = r.json()
    assert "year" in body["answer"].lower() or "1" in body["answer"]