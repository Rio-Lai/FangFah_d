from fastapi import APIRouter, HTTPException

from app.models import ListRequest, PlotProps
from app.services.listing_workflow import create_listing

router = APIRouter(prefix="/api", tags=["listings"])


@router.post("/listings", response_model=PlotProps)
async def create_listing_route(payload: ListRequest) -> PlotProps:
    try:
        return await create_listing(payload)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=f"Unknown plot: {exc.args[0]}") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
