from fastapi import APIRouter
from sse_starlette.sse import EventSourceResponse

from app.events import event_bus

router = APIRouter(prefix="/api", tags=["events"])


@router.get("/events")
async def events() -> EventSourceResponse:
    return EventSourceResponse(event_bus.subscribe(), ping=15)
