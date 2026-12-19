import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")

TICKETS_API = os.environ.get("TICKETS_API", "http://127.0.0.1:8080")
RAG_API = os.environ.get("RAG_API", "http://127.0.0.1:8004")
AGENT_API = os.environ.get("AGENT_API", "http://127.0.0.1:8005")
RAG_DOCS_DIR = os.environ.get("RAG_DOCS_DIR", str(ROOT / "services" / "rag" / "docs"))
LLM_MODEL = os.environ.get("LLM_MODEL", "gpt-4o-mini")
RAG_OFFLINE = os.environ.get("RAG_OFFLINE", "").lower() in ("1", "true", "yes")
CAPSTONE_TEST_FAST = os.environ.get("CAPSTONE_TEST_FAST", "").lower() in ("1", "true", "yes")