from fastapi import APIRouter, HTTPException

from app.models import ListRequest, PlotProps

router = APIRouter(prefix="/api", tags=["listings"])


@router.post("/listings", response_model=PlotProps)
def create_listing(payload: ListRequest) -> PlotProps:
    # BE-12 implements the seed/database update, pooling, and event emission.
    raise HTTPException(status_code=501, detail="Listing workflow is not implemented yet")
