import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

os.environ.setdefault("CAPSTONE_TEST_FAST", "1")
os.environ.setdefault("RAG_OFFLINE", "1")
os.environ.setdefault("RAG_DOCS_DIR", str(ROOT / "services" / "rag" / "docs"))


@pytest.fixture
def anyio_backend():
    return "asyncio"