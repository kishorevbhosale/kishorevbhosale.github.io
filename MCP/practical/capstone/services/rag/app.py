import os
import sys

from fastapi import FastAPI
from pydantic import BaseModel, Field

# Ensure capstone root on path when run as script
_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

from services.rag.rag import answer, get_index

app = FastAPI(title="Support RAG API", version="1.0.0")


class Ask(BaseModel):
    question: str = Field(..., min_length=1, max_length=4000)


@app.on_event("startup")
def _warm_index():
    if os.environ.get("CAPSTONE_TEST_FAST", "").lower() not in ("1", "true", "yes"):
        get_index()


@app.get("/health")
def health():
    idx = get_index()
    return {"status": "ok", "service": "rag", "chunks": len(idx.chunks)}


@app.post("/ask")
def ask(req: Ask):
    return answer(get_index(), req.question)


@app.post("/retrieve")
def retrieve(req: Ask):
    """Retrieval-only endpoint for debugging and tests."""
    idx = get_index()
    top = idx.rerank(req.question, idx.hybrid(req.question), top_n=5)
    return {"chunks": top}