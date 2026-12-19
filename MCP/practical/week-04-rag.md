# Week 4: RAG and fine-tuning decision (hands-on)

**Theory:** [Module 07](../docs/07-rag-retrieval-augmented-generation.md), [Module 08](../docs/08-fine-tuning-and-model-adaptation.md)  
**Time:** 8–10 hours  
**Output:** FastAPI RAG with hybrid + rerank + eval.jsonl

## Step 1: Project layout

```bash
mkdir -p workspace/week04/docs
cp ../docs/07-rag-retrieval-augmented-generation.md workspace/week04/docs/
cp ../docs/11-model-context-protocol-mcp.md workspace/week04/docs/
# add 8+ more .md files you care about
```

## Step 2: Core RAG module

Create `week04/rag.py` using the full Module 07 lab:

- `chunk_markdown` with heading paths
- `Index` class: BM25 + `BAAI/bge-small-en-v1.5` + `BAAI/bge-reranker-base`
- `hybrid` with RRF
- `answer()` with citation system prompt and abstain string

Create `week04/app.py` with FastAPI `POST /ask`.

```bash
pip install fastapi uvicorn sentence-transformers rank-bm25 numpy openai
uvicorn week04.app:app --reload --port 8004
```

Test:

```bash
curl -s localhost:8004/ask -H 'content-type: application/json' \
  -d '{"question":"What is retrieval augmented generation?"}' | jq
```

**Verify:** `sources` array non-empty; answer contains `[S1]`.

## Step 3: Eval set

Create `week04/eval.jsonl` — 20 lines (12 answerable, 3 exact-term, 2 table/number, 3 unanswerable).

Create `week04/eval.py` from Module 07 (Recall@5, abstain check, optional generation spot-check).

```bash
python week04/eval.py
```

Target: Recall@5 ≥ 0.75 on answerable; 3/3 unanswerable abstain.

## Step 4: Debug exercise (become expert at failures)

Break retrieval on purpose:

1. Change chunk `max_words` to 50 — re-run eval; note recall drop.
2. Remove BM25 (dense only) — compare one hard keyword query.
3. Log top-5 chunk IDs per question to `week04/retrieval_log.jsonl`.

Document findings in `week04/RAG-DEBUG.md`.

## Step 5: RAG vs fine-tuning decision memo

One page in `week04/DECISION-MEMO.md` for your domain:

| Need | RAG | LoRA fine-tune |
|------|-----|----------------|
| Fresh policy PDFs weekly | Yes | No |
| Fixed support tone / format | Partial | Yes |
| Grounded citations | Yes | Risk |

## Step 6: Optional LoRA taste (Module 08)

If you have GPU time, run Hugging Face TRL on a 50-row JSONL of (instruction, output) — otherwise read Module 08 lab and write what you would fine-tune vs RAG for ticket triage.

## Expert checkpoint

Whiteboard: ingestion path (chunk → embed → index) and query path (hybrid → rerank → prompt → LLM). Name three production failure modes.

**Next:** [Week 5: Agents & patterns](week-05-agents-and-patterns.md)