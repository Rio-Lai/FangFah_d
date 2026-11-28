"""LINE webhook adapter. Domain workflow callbacks are injected by the app integration."""

import json
from collections.abc import Awaitable, Callable

from fastapi import APIRouter, Header, HTTPException, Request

from app.line.client import verify_signature

router = APIRouter(prefix="/line", tags=["line"])
EventHandler = Callable[[dict], Awaitable[None]]
_handler: EventHandler | None = None


def configure_handler(handler: EventHandler) -> None:
    global _handler
    _handler = handler


@router.post("/webhook")
async def webhook(request: Request, x_line_signature: str | None = Header(default=None)) -> dict:
    body = await request.body()
    if not verify_signature(body, x_line_signature):
        raise HTTPException(status_code=401, detail="Invalid LINE signature")
    try:
        payload = json.loads(body)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="Invalid JSON payload") from exc
    if _handler is not None:
        for event in payload.get("events", []):
            await _handler(event)
    return {"ok": True}
