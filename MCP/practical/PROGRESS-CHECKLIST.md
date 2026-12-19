# Progress checklist

Mark each item when verified (command succeeded + you can explain it in one minute).

## Week 0 — Setup

- [ ] `python --version` is 3.11+
- [ ] `workspace/.venv` created and `pip install -r workspace/requirements.txt` succeeds
- [ ] `OPENAI_API_KEY` (or compatible base URL) works with a one-line API test

## Week 1 — Foundations

- [ ] Trained `week01/train.py`; printed 5-fold PR-AUC and threshold trade-off
- [ ] `uvicorn week01.serve:app` returns `/predict` with `model_version`
- [ ] Can explain: supervised learning, precision vs recall, why stratified split

## Week 2 — Transformers & LLMs

- [ ] Ran `week02/tokenize_demo.py` and `week02/sampling_demo.py`
- [ ] Compared temperature 0 vs 1 on the same prompt; noted verbosity/hallucination
- [ ] Can sketch self-attention on a whiteboard (Q, K, V, softmax)

## Week 3 — Prompts & embeddings

- [ ] `week03/triage.py` scores ≥ 80% on 30 ticket labels
- [ ] `week03/semantic_search.py` returns sensible top-3 for 5 manual queries
- [ ] Can explain JSON schema / structured outputs and embedding cosine similarity

## Week 4 — RAG

- [ ] Indexed ≥ 10 markdown files; `/ask` returns citations
- [ ] Unanswerable questions return exact abstain string
- [ ] `eval.py` printed Recall@5 and answer faithfulness on 20 questions

## Week 5 — Agents & patterns

- [ ] `week05/agent.py` solves multi-tool question with `trace.jsonl` logged
- [ ] LangGraph support workflow completes router → specialist → evaluator
- [ ] Can explain workflow vs agent and when `MAX_STEPS` fires

## Week 6 — MCP

- [ ] `tickets_api` + `tickets_mcp` running; Inspector lists 3 tools
- [ ] Cursor MCP shows connected; agent calls `search_tickets` from chat
- [ ] Optional: Streamable HTTP + bearer token returns 401 without header

## Week 7 — Production

- [ ] Benchmarked TTFT/throughput OR documented Ollama/vLLM numbers
- [ ] LiteLLM compose up; second identical request faster (cache)
- [ ] `pytest` faithfulness gate passes; guarded endpoint blocks injection sample

## Week 8 — Capstone

- [ ] All capstone services start via `docker compose` + one Python process
- [ ] Demo script (in capstone README) passes end-to-end
- [ ] One-page architecture diagram saved in `capstone/ARCHITECTURE.md`
- [ ] Completed one timed mock from Module 18 out loud (45 min)

**Date completed:** _______________