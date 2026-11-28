"""HTTP endpoint for the grounded Clicky assistant."""

import asyncio
import json
import sqlite3
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from app.ai.assistant import answer_assistant
from app.ai.client import AIUnavailable
from app.config import get_settings

router = APIRouter(prefix="/api", tags=["assistant"])
_WINDOW_SECONDS = 60
_MAX_REQUESTS = 20
_requests: dict[str, deque[float]] = defaultdict(deque)
_limiter_lock = asyncio.Lock()


async def _allow_request(session: str) -> bool:
    now = time.monotonic()
    async with _limiter_lock:
        queue = _requests[session]
        while queue and now - queue[0] >= _WINDOW_SECONDS:
            queue.popleft()
        if len(queue) >= _MAX_REQUESTS:
            return False
        queue.append(now)
        return True


def _log_request(question: str, target: Any, latency_ms: int) -> None:
    """Persist only the question, target label/id, and timing required by the spec."""
    target_text = json.dumps(target, ensure_ascii=False)[:1000] if target is not None else None
    db_path = Path(get_settings().database_path)
    try:
        with sqlite3.connect(db_path, timeout=1) as db:
            db.execute(
                "INSERT INTO assistant_log(question, target, latency_ms) VALUES (?, ?, ?)",
                (question[:500], target_text, latency_ms),
            )
    except sqlite3.Error:
        # Logging must not turn an otherwise successful answer into a failed request.
        pass


@router.post("/assistant")
async def assistant(payload: dict[str, Any], request: Request) -> dict[str, Any]:
    session = request.headers.get("x-session-id") or (request.client.host if request.client else "unknown")
    if len(session) > 200 or not await _allow_request(session):
        raise HTTPException(status_code=429, detail="Assistant rate limit: 20 requests per minute")

    started = time.perf_counter()
    try:
        response = await answer_assistant(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except AIUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    finally:
        latency_ms = round((time.perf_counter() - started) * 1000)
        question = payload.get("question", "")
        if isinstance(question, str):
            _log_request(question, payload.get("target"), latency_ms)
    return response
