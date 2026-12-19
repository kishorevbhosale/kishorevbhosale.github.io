# Practical hands-on track: AI/ML to expert (with Cursor)

This folder is the **implementation companion** to the course in [`../docs/00-START-HERE.md`](../docs/00-START-HERE.md). Every step is designed to run inside **Cursor**: you use Agent mode, the integrated terminal, and (from Week 6) your own MCP servers.

## What you will build

By the end you will have shipped, in code:

| Week | Docs modules | Runnable artifact |
|------|----------------|-------------------|
| 1 | 01, 02 | ML classifier trained, evaluated, served on FastAPI |
| 2 | 03, 04 | Token/attention demo + LLM API playground with sampling |
| 3 | 05, 06 | Structured JSON triage + semantic search over your docs |
| 4 | 07, 08 | Production-style RAG with hybrid search, rerank, eval |
| 5 | 09, 10 | Tool-calling agent + LangGraph support workflow |
| 6 | 11 | Tickets REST API + MCP server wired into Cursor |
| 7 | 12–15 | Gateway, benchmarks, evals, guardrails on your stack |
| 8 | 16–19 | **Capstone:** unified support platform (see below) |

## Capstone preview

**Enterprise Support Copilot (Capstone):** a single repo that exposes:

- RAG over internal Markdown runbooks (hybrid + rerank + citations)
- A support agent with tools (orders, weather, calculator pattern)
- An MCP server (tickets + `ask_docs`) consumed from Cursor
- LiteLLM gateway with fallback and caching
- Faithfulness eval gate in CI + basic guardrails (PII, injection, tool approval)

Details: [week-08-capstone.md](week-08-capstone.md) and the runnable repo [capstone/](capstone/).

## How to use this with Cursor

1. Open the folder `MCP/practical/workspace` as your Cursor workspace (or open the whole `knowledge` repo).
2. Read [00-setup-and-cursor-workflow.md](00-setup-and-cursor-workflow.md) once.
3. Follow one week guide per day (about 1–1.5 hours), in order.
4. Track completion in [PROGRESS-CHECKLIST.md](PROGRESS-CHECKLIST.md).
5. When stuck, `@`-reference the theory module, e.g. `@MCP/docs/07-rag-retrieval-augmented-generation.md`.

### Cursor habits that make you faster

- **Agent + terminal:** ask Cursor to create files under `workspace/weekNN/` and run tests; you review diffs.
- **Rules:** after Week 4, add a project rule: "RAG answers must cite sources; never invent ERR codes."
- **MCP (Week 6+):** configure `.cursor/mcp.json` in your home or project; reload MCP after changes.
- **Do not skip verification:** each week ends with a checklist. If any item fails, fix before advancing.

## Prerequisites on your machine

- Python 3.11+
- Node.js 20+ (MCP Inspector, optional)
- Docker (Week 7 gateway lab; optional Ollama locally)
- One LLM API key (OpenAI or any OpenAI-compatible endpoint via `OPENAI_BASE_URL`)

Full setup: [00-setup-and-cursor-workflow.md](00-setup-and-cursor-workflow.md).

## Week guides (start here after setup)

| # | Guide | Theory |
|---|--------|--------|
| 0 | [Setup & Cursor workflow](00-setup-and-cursor-workflow.md) | — |
| 1 | [Week 1: ML foundations](week-01-foundations.md) | [01](../docs/01-ai-ml-foundations.md), [02](../docs/02-neural-networks-and-deep-learning.md) |
| 2 | [Week 2: Transformers & LLMs](week-02-transformers-and-llms.md) | [03](../docs/03-nlp-embeddings-and-transformers.md), [04](../docs/04-large-language-models.md) |
| 3 | [Week 3: Prompts & embeddings](week-03-prompts-and-embeddings.md) | [05](../docs/05-prompt-and-context-engineering.md), [06](../docs/06-embeddings-and-vector-databases.md) |
| 4 | [Week 4: RAG](week-04-rag.md) | [07](../docs/07-rag-retrieval-augmented-generation.md), [08](../docs/08-fine-tuning-and-model-adaptation.md) |
| 5 | [Week 5: Agents & patterns](week-05-agents-and-patterns.md) | [09](../docs/09-ai-agents-fundamentals.md), [10](../docs/10-agentic-patterns-and-multi-agent-systems.md) |
| 6 | [Week 6: MCP](week-06-mcp.md) | [11](../docs/11-model-context-protocol-mcp.md) |
| 7 | [Week 7: Production](week-07-production.md) | [12](../docs/12-llm-inference-serving-and-optimization.md) – [15](../docs/15-llmops-and-production-architecture.md) |
| 8 | [Week 8: Capstone](week-08-capstone.md) | [16](../docs/16-ai-system-design-interviews.md) – [19](../docs/19-cheatsheet-and-glossary.md) |

## Expert bar (self-test after Week 8)

You are at **expert hands-on level** for this course when you can, without notes:

1. Draw train vs inference, explain overfitting, and read a confusion matrix trade-off.
2. Explain attention in three sentences and why KV cache matters at decode time.
3. Build a prompt with structured output and a 30-example eval with pass/fail criteria.
4. Debug RAG: bad chunking vs bad retrieval vs hallucination after retrieval.
5. Implement an agent loop with max steps, tool schemas, and trace logging.
6. Explain MCP host/client/server and show JSON-RPC `tools/call` in Inspector.
7. Size a gateway: fallback, cache key, rate limits, and one faithfulness metric in CI.
8. Whiteboard the capstone online/offline paths like Module 16.

If you pass [PROGRESS-CHECKLIST.md](PROGRESS-CHECKLIST.md) and the capstone demo script in Week 8, you are ready for senior/staff AI system design interviews covered in the docs.