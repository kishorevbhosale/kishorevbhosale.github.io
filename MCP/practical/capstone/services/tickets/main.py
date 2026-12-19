from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import itertools

app = FastAPI(title="Support Tickets API", version="1.0.0")
_ids = itertools.count(103)
DB: dict[str, dict] = {
    "TCK-101": {
        "id": "TCK-101",
        "title": "Login timeout on SSO",
        "status": "open",
        "body": "Users see 504 after 30s",
    },
    "TCK-102": {
        "id": "TCK-102",
        "title": "Invoice PDF missing logo",
        "status": "closed",
        "body": "Logo not rendered",
    },
}


class NewTicket(BaseModel):
    title: str
    body: str


@app.get("/health")
def health():
    return {"status": "ok", "service": "tickets", "count": len(DB)}


@app.get("/tickets")
def list_tickets(status: str | None = None, q: str | None = None, limit: int = 10):
    items = list(DB.values())
    if status:
        items = [t for t in items if t["status"] == status]
    if q:
        q_l = q.lower()
        items = [t for t in items if q_l in (t["title"] + " " + t["body"]).lower()]
    return items[: min(limit, 50)]


@app.get("/tickets/{tid}")
def get_ticket(tid: str):
    if tid not in DB:
        raise HTTPException(404, "not found")
    return DB[tid]


@app.post("/tickets", status_code=201)
def create(t: NewTicket):
    tid = f"TCK-{next(_ids)}"
    DB[tid] = {"id": tid, "title": t.title, "status": "open", "body": t.body}
    return DB[tid]