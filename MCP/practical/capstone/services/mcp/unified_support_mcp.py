#!/usr/bin/env python3
"""Single MCP server: tickets tools + documentation Q&A."""
from __future__ import annotations

import logging
import os
import sys

import httpx
from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel

_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

from services.shared.config import RAG_API, TICKETS_API

try:
    from mcp.types import ToolAnnotations
except ImportError:
    ToolAnnotations = None  # type: ignore

logging.basicConfig(stream=sys.stderr, level=logging.INFO)
mcp = FastMCP("support-platform")


class Ticket(BaseModel):
    id: str
    title: str
    status: str


def _tickets_get(path: str, **params):
    r = httpx.get(f"{TICKETS_API.rstrip('/')}{path}", params=params, timeout=15)
    r.raise_for_status()
    return r.json()


def _tool_kw(**hints):
    if ToolAnnotations is None:
        return {}
    return {"annotations": ToolAnnotations(**hints)}


@mcp.tool(**_tool_kw(readOnlyHint=True))
def list_tickets(status: str = "open", limit: int = 10) -> list[Ticket]:
    """List support tickets by status (open, pending, closed)."""
    return [
        Ticket(**t)
        for t in _tickets_get("/tickets", status=status, limit=min(limit, 20))
    ]


@mcp.tool(**_tool_kw(readOnlyHint=True))
def search_tickets(query: str, limit: int = 5) -> list[Ticket]:
    """Search ticket titles and bodies. Use before create_ticket to avoid duplicates."""
    return [
        Ticket(**t)
        for t in _tickets_get("/tickets", q=query, limit=min(limit, 20))
    ]


@mcp.tool(**_tool_kw(readOnlyHint=False, destructiveHint=False))
def create_ticket(title: str, body: str) -> Ticket:
    """Create a ticket. Call only after search_tickets and explicit user approval in the host."""
    r = httpx.post(
        f"{TICKETS_API.rstrip('/')}/tickets",
        json={"title": title, "body": body},
        timeout=15,
    )
    r.raise_for_status()
    return Ticket(**r.json())


@mcp.tool(**_tool_kw(readOnlyHint=True))
def ask_documentation(question: str) -> str:
    """Answer product/policy/runbook questions from internal markdown with citations."""
    r = httpx.post(
        f"{RAG_API.rstrip('/')}/ask",
        json={"question": question},
        timeout=90,
    )
    r.raise_for_status()
    data = r.json()
    src = ", ".join(s.get("doc", "") for s in data.get("sources", []))
    return f"{data.get('answer', '')}\n\nSources: {src or 'none'}"


@mcp.resource("tickets://{ticket_id}")
def ticket_resource(ticket_id: str) -> str:
    """Full ticket JSON including body."""
    r = httpx.get(f"{TICKETS_API.rstrip('/')}/tickets/{ticket_id}", timeout=15)
    return r.text


@mcp.prompt()
def triage_ticket(ticket_id: str) -> str:
    """Triage workflow for a ticket id."""
    return (
        f"Triage {ticket_id}: read tickets://{ticket_id}, search_tickets for duplicates, "
        "ask_documentation for related runbooks, classify S1-S4, propose owner team."
    )


if __name__ == "__main__":
    transport = os.environ.get("MCP_TRANSPORT", "stdio")
    mcp.run(transport=transport)