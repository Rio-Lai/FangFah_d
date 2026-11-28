"""Update collection plans attached to pickup groups."""

import json
import sqlite3
from datetime import date as Date
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, model_validator

from app.config import get_settings
from app.events import event_bus
from app.repositories import groups

router = APIRouter(prefix="/api/groups", tags=["groups"])


class PlanUpdate(BaseModel):
    date: Date | None = None
    point: tuple[float, float] | None = None
    baler: Literal["needed", "booked"] | None = None
    answers: dict[str, Literal["yes", "no", "waiting"]] | None = None

    @model_validator(mode="after")
    def validate_point(self):
        if self.point is not None:
            lng, lat = self.point
            if not -180 <= lng <= 180 or not -90 <= lat <= 90:
                raise ValueError("point must be a [longitude, latitude] coordinate")
        return self


def _db_path() -> Path:
    return Path(get_settings().database_path)


@router.put("/{group_id}/plan")
async def update_plan(group_id: str, payload: PlanUpdate) -> dict:
    with sqlite3.connect(_db_path()) as db:
        row = db.execute("SELECT data FROM groups_data WHERE id=?", (group_id,)).fetchone()
        if row:
            group = json.loads(row[0])
        else:
            group = next((item for item in groups() if item.get("id") == group_id), None)
            if group is None:
                raise HTTPException(404, "Group not found")

        values = payload.model_dump(exclude_unset=True, mode="json")
        current_plan = group.get("plan") or {"date": None, "point": None, "baler": "needed", "answers": {}}
        current_plan.update(values)
        if current_plan.get("date"):
            try:
                chosen_date = Date.fromisoformat(current_plan["date"])
                start, end = map(Date.fromisoformat, group["harvest_window"])
            except (KeyError, TypeError, ValueError) as exc:
                raise HTTPException(422, "Group harvest window or plan date is invalid") from exc
            if not start <= chosen_date <= end:
                raise HTTPException(422, "Plan date must fall within the group harvest window")
        answers = current_plan.get("answers") or {}
        member_ids = set(group.get("plot_ids", []))
        if not set(answers).issubset(member_ids):
            raise HTTPException(422, "Plan answers may only reference member plots")
        group["plan"] = current_plan
        db.execute("INSERT OR REPLACE INTO groups_data(id,data) VALUES(?,?)", (group_id, json.dumps(group)))
        db.commit()

    await event_bus.publish("group.updated", {"group": group})
    return group
