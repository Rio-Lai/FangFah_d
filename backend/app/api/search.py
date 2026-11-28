"""Radius and crop search for pooled groups and individual listings."""

from typing import Any

from fastapi import APIRouter, HTTPException, Query
from shapely.geometry import shape

from app.pooling import haversine_km
from app.repositories import groups, plots_geojson

router = APIRouter(prefix="/api", tags=["search"])


def _plot_point(feature: dict[str, Any]) -> tuple[float, float] | None:
    geometry = feature.get("geometry")
    if not geometry:
        return None
    point = shape(geometry).centroid
    return point.x, point.y


def _tonnes_mid(value: dict[str, Any]) -> float:
    tonnes = value.get("total_tonnes")
    if isinstance(tonnes, dict):
        try:
            return float(tonnes.get("mid", 0))
        except (TypeError, ValueError):
            return 0.0
    estimate = value.get("est")
    if isinstance(estimate, dict) and isinstance(estimate.get("tonnes"), dict):
        try:
            return float(estimate["tonnes"].get("mid", 0))
        except (TypeError, ValueError):
            return 0.0
    return 0.0


@router.get("/search")
def search(
    lng: float = Query(ge=-180, le=180),
    lat: float = Query(ge=-90, le=90),
    radius_km: float = Query(default=50, gt=0, le=500),
    crop: str | None = None,
) -> dict[str, list[dict[str, Any]]]:
    origin = (lng, lat)
    valid_crops = {"sugarcane", "rice", "maize", "cassava", "unknown"}
    if crop is not None and crop not in valid_crops:
        raise HTTPException(422, "Unsupported crop")

    found_groups = []
    for group in groups():
        if crop and group.get("crop") != crop:
            continue
        centroid = group.get("centroid")
        if not isinstance(centroid, (list, tuple)) or len(centroid) != 2:
            continue
        distance = haversine_km(origin, (float(centroid[0]), float(centroid[1])))
        if distance <= radius_km:
            found_groups.append({**group, "distance_km": round(distance, 2)})

    found_listings = []
    for feature in plots_geojson().get("features", []):
        props = feature.get("properties", {})
        if props.get("status") != "listed" or props.get("group_id"):
            continue
        if crop and props.get("crop") != crop:
            continue
        point = _plot_point(feature)
        if point is None:
            continue
        distance = haversine_km(origin, point)
        if distance <= radius_km:
            found_listings.append({**props, "distance_km": round(distance, 2)})

    found_groups.sort(key=lambda item: (-_tonnes_mid(item), item["id"]))
    found_listings.sort(key=lambda item: (-_tonnes_mid(item), item["id"]))
    return {"groups": found_groups, "listings": found_listings}
