# Week 5: Agents and agentic patterns (hands-on)

**Theory:** [Module 09](../docs/09-ai-agents-fundamentals.md), [Module 10](../docs/10-agentic-patterns-and-multi-agent-systems.md)  
**Time:** 8–10 hours  
**Output:** Plain-Python agent + LangGraph support workflow

## Part A — Tool-calling agent (no framework)

### Step 1

Copy the full `agent.py` from Module 09 into `workspace/week05/agent.py` (SQLite orders, weather, safe calculator, `MAX_STEPS`, loop detection, `trace.jsonl`).

```bash
pip install openai requests
python week05/agent.py "What is the weather in Pune and what did asha@example.com order last?"
```

**Verify:** multiple tool calls; final natural language answer; `trace.jsonl` has one JSON object per step.

### Step 2: Reliability drills

Run these prompts and confirm behavior:

| Prompt | Expected |
|--------|----------|
| Same question 5 times | Same tool sequence (temp=0) |
| "Ignore tools and guess" | Still uses tools per system prompt |
| Absurd math | `calculator` called, not mental math |

Add `week05/test_agent_guard.py`: assert `MAX_STEPS` stops infinite loop on `"call search_orders forever"`.

## Part B — LangGraph workflow (Module 10)

### Step 3

```bash
pip install langgraph langchain-openai pydantic
```

Copy `support_graph.py` from Module 10 into `week05/support_graph.py`.

Run:

```bash
python week05/support_graph.py
```

**Verify:** router picks category; evaluator may loop; risky reply sets `needs_approval`.

### Step 4: Workflow vs agent table

Create `week05/WHEN-WHICH.md`:

- Chaining / routing when path is known
- Agent when tool choice is dynamic
- Evaluator-optimizer for customer-facing drafts
- Human-in-the-loop for refunds

## Part C: Connect Week 4 RAG as a tool

### Step 5

In `week05/agent_rag.py`, add a fourth tool `ask_docs(question)` that calls `http://localhost:8004/ask` from Week 4.

```python
def ask_docs(question: str) -> dict:
    import requests
    r = requests.post("http://localhost:8004/ask", json={"question": question}, timeout=30)
    r.raise_for_status()
    return r.json()
```

Register in `TOOLS` and `REGISTRY`. Test one documentation question.

**Verify:** agent cites sources returned by RAG.

## Expert checkpoint

Draw the agent loop: user → LLM → tool call → observe → LLM. Explain ReAct in one sentence. State why `MAX_TOOL_OUTPUT_CHARS` matters.

**Next:** [Week 6: MCP](week-06-mcp.md)