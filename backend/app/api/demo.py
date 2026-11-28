"""Scripted replay of the buyer/farmer demo flow (never calls LINE/OpenAI)."""

import hmac

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from app.api.listings import create_listing_route
from app.api.requests import AnswerBody, post_answer, post_request
from app.config import get_settings
from app.repositories import groups, initialize_database
from app.models import ListRequest
from app.services.request_workflow import CreateRequest

router = APIRouter(prefix="/api/demo", tags=["demo"])


class DemoStep(BaseModel):
    n: int = Field(ge=3, le=6)


@router.post("/reset")
def reset_demo(x_demo_reset_token: str | None = Header(default=None)) -> dict[str, object]:
    expected = get_settings().demo_reset_token
    if not expected or not x_demo_reset_token or not hmac.compare_digest(x_demo_reset_token, expected):
        raise HTTPException(403, "Demo reset is not authorized")
    initialize_database(reset=True)
    return {"ok": True}


@router.post("/step")
async def run_demo_step(payload: DemoStep) -> dict[str, object]:
    settings = get_settings()
    try:
        if payload.n == 3:
            await create_listing_route(ListRequest(
                plot_id=settings.demo_snap_plot_id,
                alias="Farmer A",
                crop="sugarcane",
                rai=20,
                harvest_declared="2027-01-15",
            ))
        elif payload.n == 4:
            if not groups():
                raise HTTPException(409, "List the demo plot before replaying group formation")
        elif payload.n == 5:
            group = next(iter(groups()), None)
            if not group:
                raise HTTPException(409, "Form a pickup group before requesting a buyer")
            from app.repositories import seed_array
            buyers = seed_array("buyers.json")
            buyer = next((item for item in buyers if item.get("id") == "B-DEMO"), None)
            if buyer is None:
                raise HTTPException(409, "Demo buyer seed is unavailable")
            price = (buyer.get("price_baht_per_t") or {}).get("sugarcane") or 900
            await post_request(CreateRequest(buyer_id=buyer["id"], group_id=group["id"], price_baht_per_t=price))
        elif payload.n == 6:
            group = next((g for g in groups() if g.get("requests")), None)
            if not group:
                raise HTTPException(409, "Create a buyer request before accepting it")
            request = group["requests"][-1]
            for plot_id, answer in request.get("answers", {}).items():
                if answer == "waiting":
                    await post_answer(request["id"], AnswerBody(plot_id=plot_id, answer="yes"))
        return {"ok": True, "step": payload.n}
    except HTTPException:
        raise
    except (KeyError, ValueError) as exc:
        raise HTTPException(422, str(exc)) from exc
