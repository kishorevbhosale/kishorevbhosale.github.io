# Week 0: Environment and Cursor workflow

**Time:** 45–60 minutes  
**Read first:** [`../docs/00-START-HERE.md`](../docs/00-START-HERE.md) (skim the 8-week table)

## Step 1: Clone layout

All labs live under:

```text
MCP/practical/workspace/
  requirements.txt
  .env.example
  week01/ … week07/
  capstone/
```

Open `/Users/kbhosa/knowledge` (or only `MCP/practical/workspace`) in Cursor.

## Step 2: Python environment

In Cursor terminal:

```bash
cd MCP/practical/workspace
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
```

Copy secrets:

```bash
cp .env.example .env
# Edit .env: set OPENAI_API_KEY=sk-...
```

Quick API test (`week00/smoke_test.py`):

```bash
python week00/smoke_test.py
```

Expected: prints model reply containing "ok" and token usage if available.

## Step 3: Optional local model (saves API cost)

```bash
# macOS — install Ollama from https://ollama.com, then:
ollama pull qwen2.5:1.5b
ollama serve
```

In `.env`:

```bash
OPENAI_BASE_URL=http://localhost:11434/v1
OPENAI_API_KEY=ollama
LLM_MODEL=qwen2.5:1.5b
```

Use this for Weeks 2–5 if you do not want cloud spend. Week 7 gateway lab still benefits from one cloud key for fallback testing.

## Step 4: How to run each week in Cursor

1. Open the week guide (e.g. `week-04-rag.md`) in the editor.
2. Start a **new Agent chat** with: *"Follow week-04-rag.md step by step; create files under workspace/week04; run commands and show me verification output."*
3. Review every file Cursor creates; run verification commands yourself once.
4. Check off items in `PROGRESS-CHECKLIST.md`.

### Effective prompts for learning (not just autopilot)

After Cursor implements a step, ask:

- "Explain why we used RRF instead of averaging BM25 and cosine scores."
- "What would break if we removed the abstain path?"
- "Add one pytest that fails if citations are missing."

That turns codegen into expertise.

## Step 5: MCP Inspector (Week 6)

```bash
npm install -g @modelcontextprotocol/inspector
# or: npx @modelcontextprotocol/inspector
```

## Step 6: Docker (Week 7)

Install Docker Desktop. Verify:

```bash
docker compose version
```

## Step 7: Project rules (optional, recommended from Week 4)

Create `MCP/practical/workspace/.cursor/rules/ai-labs.mdc`:

```markdown
---
description: Hands-on AI lab conventions
globs: workspace/**/*
---
- Python 3.11+, type hints on public functions.
- RAG: answers must cite [S1] style references from retrieved chunks only.
- Agents: log JSONL traces for every tool call.
- Never commit .env or API keys.
```

## Expert checkpoint (Week 0)

You should be able to say: where labs live, how to activate the venv, which env vars select cloud vs Ollama, and how you will use Agent vs manual terminal for each week.

**Next:** [Week 1: Foundations](week-01-foundations.md)