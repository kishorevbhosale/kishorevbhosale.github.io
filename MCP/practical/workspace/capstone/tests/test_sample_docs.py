"""Sanity check: capstone sample docs exist for RAG eval."""
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "services" / "rag" / "docs"


def test_sample_docs_present():
    assert DOCS.is_dir()
    names = {p.name for p in DOCS.glob("*.md")}
    assert "api-errors.md" in names
    assert "ERR-4031" in (DOCS / "api-errors.md").read_text()


def test_refund_window_mentioned():
    text = (DOCS / "refunds.md").read_text()
    assert "1 year" in text