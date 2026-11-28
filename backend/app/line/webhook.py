"""LINE webhook adapter. Domain workflow callbacks are injected by the app integration."""

import json
from collections.abc import Awaitable, Callable

from fastapi import APIRouter, Header, HTTPException, Request

from app.line.client import verify_signature

router = APIRouter(prefix="/line", tags=["line"])
EventHandler = Callable[[dict], Awaitable[None]]
_handlers: dict[str, EventHandler] = {}


def configure_handler(event_type: str, handler: EventHandler) -> None:
    """Register a domain callback for one LINE event type at app startup."""
    _handlers[event_type] = handler


def clear_handlers() -> None:
    """Clear callbacks, primarily for application lifecycle reconfiguration."""
    _handlers.clear()


@router.post("/webhook")
async def webhook(request: Request, x_line_signature: str | None = Header(default=None)) -> dict:
    body = await request.body()
    if not verify_signature(body, x_line_signature):
        raise HTTPException(status_code=401, detail="Invalid LINE signature")
    try:
        payload = json.loads(body)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="Invalid JSON payload") from exc
    events = payload.get("events", [])
    if not isinstance(events, list):
        raise HTTPException(status_code=400, detail="events must be an array")
    supported = {"follow", "message", "postback"}
    for event in events:
        if not isinstance(event, dict):
            raise HTTPException(status_code=400, detail="Invalid event")
        event_type = event.get("type")
        if event_type not in supported:
            continue
        handler = _handlers.get(event_type)
        if handler is None:
            # Don't acknowledge work that has no domain handler; LINE may retry.
            raise HTTPException(status_code=503, detail="LINE event workflow is not configured")
        await handler(event)
    return {"ok": True}
