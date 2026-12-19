# Capstone: Enterprise Support Copilot

Build this in Week 8 following [week-08-capstone.md](../week-08-capstone.md).

## Quick start (after you scaffold services)

```bash
# from workspace/
source .venv/bin/activate
make -C capstone run   # after Makefile exists
make -C capstone test
```

## Scaffold checklist

- [ ] `services/tickets/` — FastAPI from week06
- [ ] `services/rag/` — RAG from week04 + docs in `services/rag/docs/`
- [ ] `services/mcp/` — tickets + docs MCP
- [ ] `deploy/docker-compose.yml` — from week07/litellm
- [ ] `tests/` — abstain + faithfulness sample
- [ ] `ARCHITECTURE.md`, `DEMO-SCRIPT.md`