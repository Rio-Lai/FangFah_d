"""Pure domain helpers for buyer requests and farmer responses.

Persistence, authorization, LINE delivery, and event publishing belong to the
calling service/router. This module only validates and transforms values.
"""

from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, Field


Answer = Literal["yes", "no", "waiting"]
RequestStatus = Literal["sent", "accepted", "declined"]


class RequestConflictError(ValueError):
    """Raised when an answer targets a request or plot that is no longer actionable."""


class BuyerRequest(BaseModel):
    id: str
    buyer_id: str
    group_id: str
    price_baht_per_t: float
    status: RequestStatus
    answers: dict[str, Answer]
    created_at: str


class CreateRequest(BaseModel):
    buyer_id: str = Field(min_length=1)
    group_id: str = Field(min_length=1)
    price_baht_per_t: float = Field(gt=0)


def create_request(payload: CreateRequest, plot_ids: list[str], *, now: datetime | None = None) -> BuyerRequest:
    """Create a request with every member plot initially waiting."""
    if not plot_ids:
        raise ValueError("A buyer request requires a group with at least one plot")
    if len(set(plot_ids)) != len(plot_ids):
        raise ValueError("Group plot_ids must be unique")
    timestamp = now or datetime.now(timezone.utc)
    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(tzinfo=timezone.utc)
    return BuyerRequest(
        id=f"R-{uuid4().hex[:12].upper()}",
        buyer_id=payload.buyer_id,
        group_id=payload.group_id,
        price_baht_per_t=payload.price_baht_per_t,
        status="sent",
        answers={plot_id: "waiting" for plot_id in plot_ids},
        created_at=timestamp.astimezone(timezone.utc).isoformat(),
    )


def answer_request(request: BuyerRequest, plot_id: str, answer: Literal["yes", "no"]) -> BuyerRequest:
    """Return an updated request; reject answers from non-member plots."""
    if plot_id not in request.answers:
        raise ValueError(f"Plot {plot_id!r} is not a member of this request")
    if request.status != "sent":
        raise RequestConflictError("This request is no longer accepting answers")
    if request.answers[plot_id] != "waiting":
        raise RequestConflictError("This plot has already answered this request")
    answers = dict(request.answers)
    answers[plot_id] = answer
    status: RequestStatus
    if "no" in answers.values():
        status = "declined"
    elif all(value == "yes" for value in answers.values()):
        status = "accepted"
    else:
        status = "sent"
    return request.model_copy(update={"answers": answers, "status": status})


def group_is_accepted(request: BuyerRequest) -> bool:
    """True only after every requested plot has accepted."""
    return bool(request.answers) and all(value == "yes" for value in request.answers.values())
