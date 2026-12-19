# Architecture — Enterprise Support Copilot

## Problem

Support engineers and IDE agents need **grounded answers** from runbooks and **safe actions** on tickets without N×M custom integrations.

## Online path

```mermaid
flowchart LR
    User[User / Cursor]
    MCP[MCP unified_support_mcp]
    TAPI[tickets :8080]
    RAG[rag :8004]
    GW[LiteLLM :4000 optional]
    LLM[LLM provider]

    User --> MCP
    User --> Agent[agent :8005]
    MCP --> TAPI
    MCP --> RAG
    Agent --> TAPI
    Agent --> RAG
    RAG --> GW --> LLM
    Agent --> GW
```

1. **Host (Cursor)** negotiates MCP tools: `search_tickets`, `ask_documentation`, `create_ticket`.
2. **Tickets service** is the system of record (lab: in-memory dict).
3. **RAG service** chunks markdown, hybrid retrieval (BM25 + dense + RRF), reranks, then LLM or offline extractive answer.
4. **Agent API** runs multi-step tool loop for non-MCP clients; `create_ticket` requires `approved: true`.
5. **LiteLLM** (optional) centralizes keys, fallback to Ollama, Redis cache.

## Offline path

| Job | Trigger | Output |
|-----|---------|--------|
| Doc ingest | New/updated `services/rag/docs/*.md` | Rebuild in-memory index (restart RAG or add reindex endpoint) |
| Eval regeneration | CI nightly | Extend `tests/` + faithfulness jsonl (Week 7 pattern) |
| MCP catalog | Server release | Snapshot `tools/list` schema in CI |

## Data stores (capstone scope)

- Tickets: in-process dict (replace with Postgres + API in production)
- Vectors: in-memory numpy + BM25 (replace with pgvector / managed vector DB)
- LiteLLM: Postgres + Redis
- Traces: `data/trace.jsonl`

## SLO sketch (lab targets)

| Path | p95 target | Notes |
|------|------------|-------|
| `GET /tickets` | 50 ms | No LLM |
| `POST /ask` (offline) | 2 s | Embedding load dominates cold start |
| `POST /ask` (LLM) | 5 s | Depends on gateway + model |
| MCP tool round-trip | 8 s | Includes host LLM planning |

## Capacity (rough)

Assume 500 tokens/request average, 10k questions/day:

- Tokens/day ≈ 5M → size cost from your provider price card
- RAG: 1 CPU worker + 2 GB RAM for small embedding models; GPU optional for reranker at scale
- Gateway: 1 LiteLLM instance + Redis for cache hit rate 20–40% on repeated FAQs

## Threat model (top 5)

1. **Prompt injection via docs** — mitigated by system prompt + chunk delimiter; production: injection classifier on retrieve
2. **Tool description poisoning** — pin MCP server version; code review tool strings
3. **create_ticket without approval** — host approval + API `approved` flag
4. **Token passthrough** — do not forward user JWT to tickets API; use service account
5. **Cross-tenant data** — mandatory tenant filter on retrieval (extend metadata on chunks)

## Build vs buy

| Piece | Capstone | Production |
|-------|----------|------------|
| MCP servers | FastMCP stdio | Streamable HTTP + OAuth 2.1 |
| RAG | In-memory | Managed index + ACL per chunk |
| LLM access | Direct or LiteLLM | Enterprise gateway + budgets |