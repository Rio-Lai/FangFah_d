"""In-process event bus and SSE serialization boundary."""

from collections.abc import AsyncIterator
import asyncio
import json


class EventBus:
    def __init__(self) -> None:
        self._subscribers: set[asyncio.Queue[tuple[str, dict]]] = set()

    async def publish(self, name: str, data: dict) -> None:
        for queue in tuple(self._subscribers):
            await queue.put((name, data))

    async def subscribe(self) -> AsyncIterator[str]:
        queue: asyncio.Queue[tuple[str, dict]] = asyncio.Queue()
        self._subscribers.add(queue)
        try:
            while True:
                name, data = await queue.get()
                yield f"event: {name}\ndata: {json.dumps(data)}\n\n"
        finally:
            self._subscribers.discard(queue)


event_bus = EventBus()
