"""Community thread and message endpoints."""

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.config import get_settings
from app.events import event_bus

router = APIRouter(prefix="/api/threads", tags=["threads"])


def _db_path() -> Path:
    return Path(get_settings().database_path)


class MessageBody(BaseModel):
    author: Literal["Demo Mill", "Farmer A", "Farmer B", "Province officer", "system"]
    text: str = Field(min_length=1, max_length=2000)


@router.get("")
def list_threads(persona: str = "buyer") -> list[dict]:
    del persona  # Personas affect frontend actions, never expose private user identifiers.
    with sqlite3.connect(_db_path()) as db:
        db.row_factory = sqlite3.Row
        rows = db.execute("SELECT id,kind,ref_id,title FROM threads ORDER BY id").fetchall()
        result = []
        for row in rows:
            last = db.execute("SELECT created_at FROM messages WHERE thread_id=? ORDER BY created_at DESC,rowid DESC LIMIT 1", (row["id"],)).fetchone()
            result.append({"id": row["id"], "kind": row["kind"], "ref_id": row["ref_id"], "title": row["title"], "unread": 0, "last_message_at": last[0] if last else None})
        return result


@router.get("/{thread_id}/messages")
def list_messages(thread_id: str) -> list[dict]:
    with sqlite3.connect(_db_path()) as db:
        exists = db.execute("SELECT 1 FROM threads WHERE id=?", (thread_id,)).fetchone()
        if not exists:
            raise HTTPException(404, "Thread not found")
        db.row_factory = sqlite3.Row
        rows = db.execute("SELECT id,thread_id,author,kind,text,ref,created_at FROM messages WHERE thread_id=? ORDER BY created_at,rowid", (thread_id,)).fetchall()
    return [{**dict(row), "ref": json.loads(row["ref"]) if row["ref"] else None} for row in rows]


@router.post("/{thread_id}/messages")
async def create_message(thread_id: str, payload: MessageBody) -> dict:
    message = {
        "id": f"M-{uuid4().hex[:12].upper()}", "thread_id": thread_id,
        "author": payload.author, "kind": "text", "text": payload.text,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    with sqlite3.connect(_db_path()) as db:
        exists = db.execute("SELECT 1 FROM threads WHERE id=?", (thread_id,)).fetchone()
        if not exists:
            raise HTTPException(404, "Thread not found")
        db.execute("INSERT INTO messages(id,thread_id,author,kind,text,ref,created_at) VALUES(?,?,?,?,?,?,?)", (message["id"], thread_id, payload.author, "text", payload.text, None, message["created_at"]))
        db.commit()
    await event_bus.publish("message.created", {"message": message})
    return message
