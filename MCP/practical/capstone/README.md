# Enterprise Support Copilot (capstone monorepo)

End-to-end platform from the [8-week hands-on track](../README.md): tickets API, production-style RAG, MCP for Cursor, optional LLM gateway, and a tool-calling support agent API.

## Quick start

```bash
cd MCP/practical/capstone
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # set OPENAI_API_KEY or use Ollama vars

# Terminal 1 — all Python services
make run

# Terminal 2 — tests (retrieval + tickets; no LLM required)
make test

# Terminal 3 — optional gateway (needs Docker + OPENAI_API_KEY)
make gateway

# Ask docs from CLI
make demo
```

## Services

| Service | Port | Path |
|---------|------|------|
| Tickets REST API | 8080 | `services/tickets/main.py` |
| RAG API | 8004 | `services/rag/app.py` |
| Support agent API | 8005 | `services/agent_api/main.py` |
| LiteLLM gateway | 4000 | `deploy/docker-compose.yml` |
| Unified MCP (stdio) | — | `services/mcp/unified_support_mcp.py` |

## Cursor MCP

Copy and edit paths:

```bash
cp config/mcp.json.example ~/.cursor/mcp.json
```

Start `make run`, then in Cursor ask: *"Search open tickets for SSO and explain ERR-4031 from docs."*

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — online/offline paths, threat model, sizing
- [DEMO-SCRIPT.md](DEMO-SCRIPT.md) — 5-minute demo flow