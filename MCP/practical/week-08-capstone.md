# Week 8: Capstone — Enterprise Support Copilot

**Theory:** Integrates [07](../docs/07-rag-retrieval-augmented-generation.md), [09](../docs/09-ai-agents-fundamentals.md), [11](../docs/11-model-context-protocol-mcp.md), [13](../docs/13-evaluation-and-observability.md), [15](../docs/15-llmops-and-production-architecture.md), [16](../docs/16-ai-system-design-interviews.md)  
**Time:** 12–16 hours  
**Output:** One demoable platform + architecture doc + interview mocks

## Capstone vision

You build **Support Copilot Platform**: internal users and Cursor agents share the same capabilities through MCP, while customers could later hit a REST API. Everything runs from [`capstone/`](capstone/) (full monorepo).

```mermaid
flowchart TB
    subgraph Hosts["Hosts"]
        Cursor["Cursor + MCP"]
        CLI["capstone-cli"]
    end
    subgraph MCP_Layer["MCP servers"]
        T["tickets_mcp"]
        D["docs_mcp"]
    end
    subgraph Services["Services"]
        API["tickets_api :8080"]
        RAG["rag_api :8004"]
        GW["LiteLLM :4000"]
    end
  Cursor --> T & D
    CLI --> RAG
    T --> API
    D --> RAG
    RAG --> GW
```

## Acceptance criteria (must all pass)

1. `docker compose -f capstone/docker-compose.yml up` starts LiteLLM + Redis + Postgres (from Week 7).
2. `make capstone-run` (or documented shell script) starts tickets API, RAG API, both MCP servers.
3. Cursor connected to `tickets` + `docs` MCP; demo prompt succeeds (see below).
4. `pytest capstone/tests/` passes (health, RAG abstain, faithfulness gate on fixture set).
5. `capstone/ARCHITECTURE.md` has online/offline diagram and capacity rough estimate.
6. You deliver a 5-minute demo video or live script recorded in `capstone/DEMO-SCRIPT.md`.

## Phase 1: Monorepo layout (Day 1)

```bash
mkdir -p workspace/capstone/{services/mcp,services/rag,services/tickets,tests,deploy}
```

| Path | Purpose |
|------|---------|
| `services/tickets/` | Week 6 API (copy) |
| `services/rag/` | Week 4 RAG + app |
| `services/mcp/tickets_mcp.py` | Week 6 |
| `services/mcp/docs_mcp.py` | Week 6 |
| `deploy/docker-compose.yml` | LiteLLM stack |
| `capstone/Makefile` | `run`, `test`, `demo` targets |

**Cursor prompt:**

> Scaffold capstone per week-08-capstone.md: copy week04, week06, week07/litellm into capstone with relative paths; add Makefile run target that starts all Python services in background.

## Phase 2: Unified configuration (Day 2)

Create `capstone/.env.example`:

```bash
OPENAI_API_KEY=
TEAM_KEY=
LITELLM_URL=http://localhost:4000/v1
TICKETS_API=http://localhost:8080
RAG_URL=http://localhost:8004
RAG_DOCS_DIR=services/rag/docs
```

All services read env vars only — no hardcoded keys.

Add `capstone/services/rag/docs/` with at least:

- `refunds.md`
- `ssO-runbook.md`
- `api-errors.md` (include `ERR-4031`)
- `pricing.md`

## Phase 3: Composite MCP server (optional expert)

Instead of two MCP entries, create `unified_support_mcp.py`:

```python
"""Single MCP server mounting tickets tools + ask_documentation."""
from mcp.server.fastmcp import FastMCP
# import ticket tools from tickets_mcp module
# import ask_documentation from docs_mcp module
mcp = FastMCP("support-platform")
# re-register all tools on one FastMCP instance
```

One Cursor server reduces host connector count — explain trade-off in ARCHITECTURE.md.

## Phase 4: Agent API facade (Day 3)

Create `capstone/services/agent_api/main.py` — thin FastAPI:

- `POST /support` — runs Week 5 agent with tools: `search_orders`, `ask_docs`, `search_tickets`, `create_ticket` (HTTP to other services)
- Enforces `X-Request-ID` header; appends to `trace.jsonl`
- Max 8 steps

This is the "product API" behind MCP for non-Cursor clients.

## Phase 5: Production hardening (Day 4)

1. **Guardrails:** wrap `agent_api` input with Presidio redact (Week 7).
2. **Tool policy:** `create_ticket` requires `{"approved": true}` in body from human or MCP host approval simulation.
3. **Eval CI:** `capstone/tests/test_rag_abstain.py`, `test_faithfulness_sample.py` (10-row fixture).
4. **Version pins:** `requirements.txt` with locked major versions.

## Phase 6: Demo script (Day 5)

Create `capstone/DEMO-SCRIPT.md`:

### Demo A — Cursor MCP (2 min)

1. Start stack: `make -C capstone run`
2. In Cursor: "Search tickets for SSO. If none, create one. Then ask documentation what ERR-4031 means."
3. Show tool calls in MCP log.

### Demo B — CLI (1 min)

```bash
python capstone/cli.py ask "What is the refund window for defective items?"
```

### Demo C — Failure handling (1 min)

- Ask CEO phone number → RAG abstains
- Send injection in ticket body → guarded path blocks or model ignores

### Demo D — Gateway (1 min)

- Show LiteLLM key spend after 10 requests
- Toggle `mock_testing_fallbacks` → local model answers

## Phase 7: Architecture document

`capstone/ARCHITECTURE.md` must include:

1. **Problem statement** (support load, need grounded answers + safe actions)
2. **Online path** diagram (user → host → MCP → services → gateway → LLM)
3. **Offline path** (doc ingestion, re-embed job, eval regeneration)
4. **Data stores** (in-memory tickets lab DB; vector index in memory; Postgres for LiteLLM keys)
5. **SLO sketch:** p95 RAG &lt; 3s, ticket search &lt; 200ms
6. **Threat model:** top 5 from Module 14 applied to MCP tool descriptions
7. **Build vs buy:** why LiteLLM vs raw provider SDK

## Phase 8: Interview prep (Day 6–7)

From [Module 18](../docs/18-interview-question-bank-and-mock-rounds.md):

1. **45-min mock:** "Design RAG for 10k Confluence pages with ACLs" — use your capstone as baseline.
2. **20-min mock:** "When MCP vs in-process tools?"
3. **Revise** [Module 19](../docs/19-cheatsheet-and-glossary.md) cheat sheet once.

Record answers in `capstone/MOCK-NOTES.md`.

## Starter Makefile

```makefile
.PHONY: run test demo
run:
\tuvicorn capstone.services.tickets.tickets_api:app --port 8080 &
\tuvicorn capstone.services.rag.app:app --port 8004 &
\t@echo "Start LiteLLM: cd capstone/deploy && docker compose up -d"
test:
\tpytest capstone/tests -q
demo:
\tpython capstone/cli.py ask "Summarize open SSO tickets and ERR-4031"
```

Adjust module paths to match your scaffold.

## Expert bar — capstone complete

You can demo without reading code, explain every arrow in the diagram, defend one trade-off you made (in-memory index vs Pinecone), and estimate monthly LLM cost for 10k questions/day at 500 tokens each.

**Congratulations:** update [PROGRESS-CHECKLIST.md](PROGRESS-CHECKLIST.md) and keep the repo as your portfolio piece for AI lead interviews.