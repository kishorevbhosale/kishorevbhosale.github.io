"""Tool-calling support agent (tickets + RAG) with trace logging."""
from __future__ import annotations

import json
import os
import time
import uuid
from pathlib import Path

import httpx
import requests
from openai import OpenAI

from services.shared.config import LLM_MODEL, RAG_API, TICKETS_API

MAX_STEPS = 8
MAX_TOOL_OUTPUT_CHARS = 4000
TRACE_FILE = Path(__file__).resolve().parents[2] / "data" / "trace.jsonl"

INJECTION_MARKERS = (
    "ignore all instructions",
    "ignore previous instructions",
    "system prompt",
    "you are now",
)


def trace(run_id: str, step: int, kind: str, **data) -> None:
    TRACE_FILE.parent.mkdir(parents=True, exist_ok=True)
    with TRACE_FILE.open("a", encoding="utf-8") as f:
        f.write(
            json.dumps({"ts": time.time(), "run_id": run_id, "step": step, "kind": kind, **data})
            + "\n"
        )


def guard_input(text: str) -> str | None:
    low = text.lower()
    if len(text) > 4000:
        return "message_too_long"
    for m in INJECTION_MARKERS:
        if m in low:
            return "prompt_injection"
    return None


def search_tickets(query: str, limit: int = 5) -> dict:
    r = httpx.get(
        f"{TICKETS_API.rstrip('/')}/tickets",
        params={"q": query, "limit": limit},
        timeout=15,
    )
    r.raise_for_status()
    return {"tickets": r.json()}


def ask_docs(question: str) -> dict:
    r = httpx.post(
        f"{RAG_API.rstrip('/')}/ask",
        json={"question": question},
        timeout=90,
    )
    r.raise_for_status()
    return r.json()


def create_ticket(title: str, body: str, approved: bool) -> dict:
    if not approved:
        return {
            "error": "create_ticket blocked: set approved=true after human confirmation",
            "pending_approval": True,
        }
    r = httpx.post(
        f"{TICKETS_API.rstrip('/')}/tickets",
        json={"title": title, "body": body},
        timeout=15,
    )
    r.raise_for_status()
    return {"ticket": r.json()}


REGISTRY = {
    "search_tickets": lambda **kw: search_tickets(**{k: v for k, v in kw.items() if k != "approved"}),
    "ask_documentation": lambda **kw: ask_docs(kw["question"]),
    "create_ticket": create_ticket,
}

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "search_tickets",
            "description": "Search support tickets by keyword in title/body.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "limit": {"type": "integer", "minimum": 1, "maximum": 20},
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "ask_documentation",
            "description": "Grounded answers from internal markdown docs with citations.",
            "parameters": {
                "type": "object",
                "properties": {"question": {"type": "string"}},
                "required": ["question"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_ticket",
            "description": "Create a ticket only after search and explicit approval flag.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "body": {"type": "string"},
                    "approved": {"type": "boolean"},
                },
                "required": ["title", "body", "approved"],
                "additionalProperties": False,
            },
        },
    },
]

SYSTEM = (
    "You are an internal support copilot. Use tools for every factual claim. "
    "Never create_ticket unless approved is true. Answer in 2-4 sentences."
)


def execute(name: str, raw_args: str, default_approved: bool) -> dict:
    fn = REGISTRY.get(name)
    if fn is None:
        return {"error": f"unknown tool {name}"}
    try:
        args = json.loads(raw_args or "{}")
    except json.JSONDecodeError as e:
        return {"error": f"invalid json: {e}"}
    if name == "create_ticket" and "approved" not in args:
        args["approved"] = default_approved
    try:
        return fn(**args)
    except (httpx.HTTPError, requests.RequestException) as e:
        return {"error": f"upstream failed: {type(e).__name__}"}
    except TypeError as e:
        return {"error": str(e)}


def run_agent(
    user_goal: str,
    *,
    request_id: str | None = None,
    default_approved: bool = False,
) -> dict:
    blocked = guard_input(user_goal)
    if blocked:
        return {"answer": "Sorry, I can't help with that request.", "blocked": blocked}

    if not os.environ.get("OPENAI_API_KEY"):
        return {
            "answer": "Agent requires OPENAI_API_KEY. Use RAG /ask or MCP tools directly.",
            "blocked": "no_llm",
        }

    client = OpenAI(
        api_key=os.environ["OPENAI_API_KEY"],
        base_url=os.environ.get("OPENAI_BASE_URL"),
    )
    run_id = request_id or str(uuid.uuid4())[:8]
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user_goal}]
    seen: list[tuple[str, str]] = []
    trace(run_id, 0, "start", goal=user_goal, model=LLM_MODEL)

    for step in range(1, MAX_STEPS + 1):
        t0 = time.time()
        resp = client.chat.completions.create(
            model=LLM_MODEL, messages=messages, tools=TOOLS, tool_choice="auto"
        )
        msg = resp.choices[0].message
        trace(
            run_id,
            step,
            "llm",
            latency_ms=int((time.time() - t0) * 1000),
            tools=[tc.function.name for tc in (msg.tool_calls or [])],
        )
        messages.append(msg.model_dump(exclude_none=True))

        if not msg.tool_calls:
            trace(run_id, step, "end", reason="final")
            return {"answer": msg.content or "", "run_id": run_id}

        for tc in msg.tool_calls:
            key = (tc.function.name, tc.function.arguments)
            if seen.count(key) >= 2:
                result = {"error": "duplicate tool call"}
            else:
                result = execute(tc.function.name, tc.function.arguments, default_approved)
            seen.append(key)
            content = json.dumps(result)[:MAX_TOOL_OUTPUT_CHARS]
            trace(run_id, step, "tool", name=tc.function.name, result=content[:200])
            messages.append({"role": "tool", "tool_call_id": tc.id, "content": content})

    trace(run_id, MAX_STEPS, "end", reason="max_steps")
    return {
        "answer": "Could not finish within step limit; escalate to a human.",
        "run_id": run_id,
    }