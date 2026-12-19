import os
import sys

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

from services.agent_api.agent import run_agent

app = FastAPI(title="Support Agent API", version="1.0.0")


class SupportRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    approved: bool = Field(
        False,
        description="When true, allows create_ticket tool to succeed",
    )


@app.get("/health")
def health():
    return {"status": "ok", "service": "agent"}


@app.post("/support")
def support(
    req: SupportRequest,
    x_request_id: str | None = Header(None, alias="X-Request-ID"),
):
    if not x_request_id:
        raise HTTPException(400, "X-Request-ID header required")
    return run_agent(
        req.message,
        request_id=x_request_id,
        default_approved=req.approved,
    )