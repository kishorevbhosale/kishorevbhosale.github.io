#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
make run
echo "MCP (separate terminal):"
echo "  PYTHONPATH=. .venv/bin/python services/mcp/unified_support_mcp.py"