#!/usr/bin/env python3
"""CLI for RAG and tickets without MCP."""
import argparse
import json
import os
import sys

import httpx
from dotenv import load_dotenv

load_dotenv()
RAG = os.environ.get("RAG_API", "http://127.0.0.1:8004")
TICKETS = os.environ.get("TICKETS_API", "http://127.0.0.1:8080")


def cmd_ask(question: str) -> int:
    r = httpx.post(f"{RAG.rstrip('/')}/ask", json={"question": question}, timeout=120)
    r.raise_for_status()
    print(json.dumps(r.json(), indent=2))
    return 0


def cmd_tickets(query: str) -> int:
    r = httpx.get(f"{TICKETS.rstrip('/')}/tickets", params={"q": query}, timeout=30)
    r.raise_for_status()
    print(json.dumps(r.json(), indent=2))
    return 0


def main() -> int:
    p = argparse.ArgumentParser(description="Support Copilot CLI")
    sub = p.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("ask", help="RAG question")
    a.add_argument("question")
    t = sub.add_parser("tickets", help="Search tickets")
    t.add_argument("query")
    args = p.parse_args()
    if args.cmd == "ask":
        return cmd_ask(args.question)
    return cmd_tickets(args.query)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except httpx.HTTPError as e:
        print(f"HTTP error: {e}", file=sys.stderr)
        sys.exit(1)