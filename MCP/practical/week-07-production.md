# Week 7: Inference, evals, security, LLMOps (hands-on)

**Theory:** [Modules 12–15](../docs/12-llm-inference-serving-and-optimization.md)  
**Time:** 10–12 hours (spread across three sessions)  
**Output:** Benchmark numbers, LiteLLM stack, faithfulness pytest, guarded endpoint

## Session A — Inference (Module 12)

### Step 1: Pick one serving path

**Option A — Ollama (Mac, no GPU):**

```bash
ollama pull qwen2.5:1.5b
OLLAMA_NUM_PARALLEL=8 ollama serve
```

**Option B — vLLM (Linux + NVIDIA GPU):** see Module 12 Docker one-liner.

### Step 2: Benchmark

Create `week07/bench.py` from Module 12. Run:

```bash
python week07/bench.py http://localhost:11434/v1 qwen2.5:1.5b
```

Save output to `week07/BENCH-RESULTS.txt`.

### Step 3: KV calculator

```bash
pip install huggingface_hub
python week07/kv_calc.py Qwen/Qwen2.5-1.5B-Instruct
```

Write two sentences: what increases KV memory (seq len, batch, layers).

## Session B — Evaluation (Module 13)

### Step 4: Faithfulness eval on Week 4 RAG

```bash
mkdir -p workspace/week07/evals/data
```

Follow Module 13 lab:

- `evals/data/faithfulness_v1.jsonl` (30 rows with human labels)
- `evals/judge.py` rubric
- `evals/run_eval.py` calibration vs human labels
- `pytest test_faithfulness_gate.py` — fail if accuracy &lt; 0.85

Point judge at your RAG: regenerate `context` and `answer` fields by calling `week04/app.py` for each question.

## Session C — Security (Module 14)

### Step 5: Guarded mini-app

Copy `guarded_app.py` pattern from Module 14 into `week07/guarded_app.py` (Presidio redact, injection classifier, tenant filter, tool approval map).

```bash
pip install presidio-analyzer presidio-anonymizer transformers torch
python -m spacy download en_core_web_lg
uvicorn week07.guarded_app:app --port 8007
```

Test POST `/chat` with injection string; expect blocked.

## Session D — LLMOps gateway (Module 15)

### Step 6: LiteLLM compose

```bash
mkdir -p workspace/week07/litellm
```

Copy `config.yaml` and `docker-compose.yml` from Module 15 into `week07/litellm/`.

```bash
cd week07/litellm
export OPENAI_API_KEY=sk-...
docker compose up -d
```

Generate team key, run duplicate request timing test and fallback test from Module 15.

### Step 7: Point Week 4 RAG at gateway

In `week04/rag.py`, set OpenAI client:

```python
client = OpenAI(
    base_url=os.environ.get("OPENAI_BASE_URL", "http://localhost:4000/v1"),
    api_key=os.environ["TEAM_KEY"],
)
```

**Verify:** RAG still answers; spend visible in `/key/info`.

## Session E — Observability stub

Add OpenTelemetry or Langfuse to one path (Module 13):

- Wrap `answer()` in a span `rag.answer`
- Log `retrieved_ids` as span attribute

## Expert checkpoint

State TTFT vs TPOT; one faithfulness metric; prompt injection via retrieved doc; why gateway owns fallbacks and cache keys.

**Next:** [Week 8: Capstone](week-08-capstone.md)