"""Read-only endpoints backed by generated seed data."""

from datetime import date

from fastapi import APIRouter, HTTPException
from shapely.geometry import box, shape

from app.repositories import groups, load_seed, plots_geojson, seed_array, seed_collection, state_snapshot

router = APIRouter(prefix="/api")


@router.get("/national")
def national():
    return load_seed("national.geojson", {"type": "FeatureCollection", "features": []})


@router.get("/tile")
def tile():
    return seed_collection("tile.json")


@router.get("/plots")
def plots(bbox: str | None = None):
    result = plots_geojson()
    if not bbox:
        return result
    try:
        west, south, east, north = map(float, bbox.split(","))
    except (ValueError, TypeError):
        raise HTTPException(status_code=422, detail="bbox must be west,south,east,north")
    if west > east or south > north:
        raise HTTPException(status_code=422, detail="bbox bounds are invalid")
    result["features"] = [feature for feature in result.get("features", []) if _in_bbox(feature, west, south, east, north)]
    return result


@router.get("/groups")
def get_groups():
    return groups()


@router.get("/buyers")
def buyers():
    return seed_array("buyers.json")


@router.get("/hotspots")
def hotspots(bbox: str | None = None, since: date | None = None):
    rows = seed_array("hotspots.json")
    if since:
        rows = [row for row in rows if row.get("date", "") >= since.isoformat()]
    if bbox:
        try:
            west, south, east, north = map(float, bbox.split(","))
            rows = [row for row in rows if west <= row.get("lng", 0) <= east and south <= row.get("lat", 0) <= north]
        except ValueError:
            return []
    return rows


@router.get("/state")
def state():
    return state_snapshot()


def _in_bbox(feature: dict, west: float, south: float, east: float, north: float) -> bool:
    geometry = feature.get("geometry") or {}
    try:
        return bool(shape(geometry).intersects(box(west, south, east, north)))
    except (TypeError, ValueError, KeyError):
        return False
