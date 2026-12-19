# Hands-on workspace

All code you write during the 8-week track lives here.

1. [Setup](../00-setup-and-cursor-workflow.md)
2. Create `week01/`, `week02/`, … as you progress (or ask Cursor to scaffold from each week guide).
3. Capstone merges prior weeks under `capstone/`.

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python week00/smoke_test.py
```