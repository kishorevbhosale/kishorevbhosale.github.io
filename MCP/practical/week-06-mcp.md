# Week 6: Model Context Protocol (hands-on in Cursor)

**Theory:** [Module 11](../docs/11-model-context-protocol-mcp.md)  
**Time:** 8–10 hours  
**Output:** Tickets API + MCP server in Cursor + optional HTTP gateway

This week is the bridge between your backend skills and how Cursor loads tools.

## Step 1: Fake tickets API

```bash
mkdir -p workspace/week06
```

Create `week06/tickets_api.py` — full FastAPI app from Module 11 lab (`TCK-101`, `TCK-102`, list/search/create).

```bash
uvicorn week06.tickets_api:app --port 8080
```

## Step 2: MCP server

```bash
pip install "mcp[cli]" httpx
```

Create `week06/tickets_mcp.py` from Module 11:

- Tools: `list_tickets`, `search_tickets`, `create_ticket`
- Resource: `tickets://{ticket_id}`
- Prompt: `triage_ticket`

Run stdio:

```bash
python week06/tickets_mcp.py
```

## Step 3: MCP Inspector

Terminal 2:

```bash
npx @modelcontextprotocol/inspector python workspace/week06/tickets_mcp.py
```

**Verify:**

- Initialize succeeds
- `search_tickets` with `query=sso` → TCK-101
- Resource read `tickets://TCK-101`
- Prompt `triage_ticket` returns template text

## Step 4: Wire into Cursor

Create **project** config `MCP/practical/workspace/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "tickets": {
      "command": "/absolute/path/to/MCP/practical/workspace/.venv/bin/python",
      "args": ["/absolute/path/to/MCP/practical/workspace/week06/tickets_mcp.py"],
      "env": {
        "TICKETS_API": "http://localhost:8080"
      }
    }
  }
}
```

Replace paths with your machine. Reload MCP in Cursor settings.

**Verify:** green connection; 3 tools listed.

## Step 5: Cursor acceptance test

In Agent chat (with tickets API running):

> Is there an open ticket about SSO? If not, create one titled "SSO logout loop" with body describing 504 after 30s.

**Verify:** `search_tickets` then user approval for `create_ticket` if needed.

## Step 6: RAG MCP tool (combine Week 4)

Create `week06/docs_mcp.py` — thin FastMCP server:

```python
import os
import httpx
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("docs")
RAG_URL = os.environ.get("RAG_URL", "http://localhost:8004/ask")

@mcp.tool()
def ask_documentation(question: str) -> str:
    """Answer from internal markdown docs with citations. Use for product/policy questions."""
    r = httpx.post(RAG_URL, json={"question": question}, timeout=60)
    r.raise_for_status()
    data = r.json()
    src = ", ".join(f"{s['doc']}" for s in data.get("sources", []))
    return f"{data.get('answer', '')}\n\nSources: {src}"

if __name__ == "__main__":
    mcp.run()
```

Add to `mcp.json` as `docs` server. Start Week 4 RAG on 8004.

## Step 7: Streamable HTTP + bearer (optional expert)

```bash
MCP_TRANSPORT=streamable-http python week06/tickets_mcp.py
```

Use nginx fragment from Module 11 or a simple FastAPI middleware that checks `Authorization: Bearer lab-secret`.

Test with `curl` initialize JSON-RPC; 401 without token.

## Step 8: JSON-RPC literacy

In `week06/PROTOCOL-NOTES.md`, paste one `tools/call` request and response you captured from Inspector. Label: `id`, `method`, `result.content`, `isError`.

## Expert checkpoint

Explain N×M problem, why servers cannot see full chat, tool `readOnlyHint`, and difference between JSON-RPC error vs `isError` tool result.

**Next:** [Week 7: Production](week-07-production.md)