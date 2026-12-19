import logging
import os
import sys

import httpx
from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel

try:
    from mcp.types import ToolAnnotations
except ImportError:
    ToolAnnotations = None  # older SDK

logging.basicConfig(stream=sys.stderr, level=logging.INFO)
API = os.environ.get("TICKETS_API", "http://localhost:8080")
mcp = FastMCP("tickets")


class Ticket(BaseModel):
    id: str
    title: str
    status: str


def _get(path: str, **params):
    r = httpx.get(f"{API}{path}", params=params, timeout=10)
    r.raise_for_status()
    return r.json()


def _tool_kw(**hints):
    if ToolAnnotations is None:
        return {}
    return {"annotations": ToolAnnotations(**hints)}


@mcp.tool(**_tool_kw(readOnlyHint=True))
def list_tickets(status: str = "open", limit: int = 10) -> list[Ticket]:
    """List tickets by status ('open', 'pending', 'closed'). Max 20."""
    return [
        Ticket(**t)
        for t in _get("/tickets", status=status, limit=min(limit, 20))
    ]


@mcp.tool(**_tool_kw(readOnlyHint=True))
def search_tickets(query: str, limit: int = 5) -> list[Ticket]:
    """Full-text search over ticket titles and bodies. Use before create_ticket to avoid duplicates."""
    return [
        Ticket(**t)
        for t in _get("/tickets", q=query, limit=min(limit, 20))
    ]


@mcp.tool(**_tool_kw(readOnlyHint=False, destructiveHint=False))
def create_ticket(title: str, body: str) -> Ticket:
    """Create a ticket. Only call after search_tickets found no duplicate and the user agreed."""
    r = httpx.post(f"{API}/tickets", json={"title": title, "body": body}, timeout=10)
    r.raise_for_status()
    return Ticket(**r.json())


@mcp.resource("tickets://{ticket_id}")
def ticket_resource(ticket_id: str) -> str:
    """Full ticket including body."""
    r = httpx.get(f"{API}/tickets/{ticket_id}", timeout=10)
    return r.text


@mcp.prompt()
def triage_ticket(ticket_id: str) -> str:
    """Triage a ticket."""
    return (
        f"Triage ticket {ticket_id}: read tickets://{ticket_id}, search for duplicates, "
        "classify severity S1-S4, suggest an owning team, list missing info."
    )


if __name__ == "__main__":
    transport = os.environ.get("MCP_TRANSPORT", "stdio")
    mcp.run(transport=transport)