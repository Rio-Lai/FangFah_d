"""Spatial and temporal pooling for compatible crop residue listings."""

from datetime import date, datetime
from math import asin, cos, radians, sin, sqrt
from typing import Any

from shapely.geometry import shape, mapping
from shapely.ops import unary_union

EARTH_RADIUS_KM = 6371.0088
MAX_DISTANCE_KM = 5.0
MAX_HARVEST_GAP_DAYS = 7
HULL_BUFFER_METERS = 60


def haversine_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Great-circle distance for (longitude, latitude) coordinate pairs."""
    lon1, lat1 = map(radians, a)
    lon2, lat2 = map(radians, b)
    dlon, dlat = lon2 - lon1, lat2 - lat1
    h = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_KM * asin(sqrt(min(1.0, h)))


def _as_date(value: str | date | datetime | None) -> date | None:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except (TypeError, ValueError):
        return None


def _harvest(plot: dict[str, Any]) -> date | None:
    harvest = plot.get("harvest") or {}
    declared = _as_date(harvest.get("declared"))
    if declared:
        return declared
    satellite = _as_date(harvest.get("satellite"))
    return satellite.replace(year=satellite.year + 1) if satellite else None


def _centroid(plot: dict[str, Any]) -> tuple[float, float]:
    if plot.get("centroid_lng") is not None and plot.get("centroid_lat") is not None:
        return float(plot["centroid_lng"]), float(plot["centroid_lat"])
    geometry = plot.get("geometry") or plot.get("geometry_geojson")
    if geometry:
        point = shape(geometry).centroid
        return point.x, point.y
    raise ValueError(f"Plot {plot.get('id', '<unknown>')} has no centroid or geometry")


def _spatial_components(plots: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    """Return connected components where neighboring centroids are within 5 km."""
    remaining = set(range(len(plots)))
    components: list[list[dict[str, Any]]] = []
    points = [_centroid(plot) for plot in plots]
    while remaining:
        seed = remaining.pop()
        component = {seed}
        frontier = [seed]
        while frontier:
            current = frontier.pop()
            neighbors = {
                idx for idx in remaining
                if haversine_km(points[current], points[idx]) <= MAX_DISTANCE_KM
            }
            remaining.difference_update(neighbors)
            component.update(neighbors)
            frontier.extend(neighbors)
        if len(component) >= 2:
            components.append([plots[idx] for idx in sorted(component)])
    return components


def _temporal_components(plots: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    dated = sorted(((_harvest(plot), plot) for plot in plots if _harvest(plot)), key=lambda item: item[0])
    groups: list[list[dict[str, Any]]] = []
    for harvest_date, plot in dated:
        if not groups or (harvest_date - _harvest(groups[-1][0])).days > MAX_HARVEST_GAP_DAYS:
            groups.append([plot])
        else:
            groups[-1].append(plot)
    return [group for group in groups if len(group) >= 2]


def _group_hull(plots: list[dict[str, Any]]) -> dict[str, Any] | None:
    geometries = []
    for plot in plots:
        raw = plot.get("geometry") or plot.get("geometry_geojson")
        if raw:
            geometries.append(shape(raw))
    if len(geometries) != len(plots):
        return None
    # Buffer in meters by projecting to local UTM, then return WGS84 GeoJSON.
    from pyproj import CRS, Transformer
    from shapely.ops import transform

    merged = unary_union(geometries)
    lon, lat = merged.centroid.x, merged.centroid.y
    zone = int((lon + 180) // 6) + 1
    utm = CRS.from_epsg((32600 if lat >= 0 else 32700) + zone)
    forward = Transformer.from_crs("EPSG:4326", utm, always_xy=True).transform
    backward = Transformer.from_crs(utm, "EPSG:4326", always_xy=True).transform
    polygon = transform(backward, transform(forward, merged).convex_hull.buffer(HULL_BUFFER_METERS))
    return mapping(polygon)


def _estimate_value(plot: dict[str, Any], key: str) -> float | None:
    estimate = plot.get("est")
    if hasattr(estimate, "model_dump"):
        estimate = estimate.model_dump()
    if not isinstance(estimate, dict):
        return None
    value = estimate.get("tonnes") if key == "tonnes" else estimate.get(key)
    if hasattr(value, "model_dump"):
        value = value.model_dump()
    if isinstance(value, dict) and key == "tonnes":
        return float(value[key])
    return float(value) if isinstance(value, (int, float)) else None


def _total_tonnes(plots: list[dict[str, Any]]) -> dict[str, float] | None:
    values = []
    for plot in plots:
        estimate = plot.get("est")
        if hasattr(estimate, "model_dump"):
            estimate = estimate.model_dump()
        tonnes = estimate.get("tonnes") if isinstance(estimate, dict) else None
        if hasattr(tonnes, "model_dump"):
            tonnes = tonnes.model_dump()
        if not isinstance(tonnes, dict):
            return None
        values.append([tonnes.get(part) for part in ("low", "mid", "high")])
    if any(any(value is None for value in row) for row in values):
        return None
    return {part: sum(row[i] for row in values) for i, part in enumerate(("low", "mid", "high"))}


def form_groups(plots: list[dict[str, Any]], district: str = "Takhli") -> list[dict[str, Any]]:
    """Build group candidates from listed/grouped, same-crop plots.

    Plots with unknown crops or no usable harvest date are excluded. Harvest
    windows are partitioned so each group's first/last date spans at most 7 days.
    Groups with missing estimate fields or polygon geometry are omitted because
    the API contract requires a complete estimate range and Polygon hull.
    """
    candidates = [p for p in plots if p.get("status") in {"listed", "grouped"}
                  and p.get("crop") not in {None, "unknown"} and _harvest(p)]
    by_crop: dict[str, list[dict[str, Any]]] = {}
    for plot in candidates:
        by_crop.setdefault(str(plot["crop"]), []).append(plot)

    output: list[dict[str, Any]] = []
    group_number = 0
    for crop_plots in by_crop.values():
        for spatial in _spatial_components(crop_plots):
            for temporal in _temporal_components(spatial):
                dates = [_harvest(p) for p in temporal]
                centroids = [_centroid(p) for p in temporal]
                hull = _group_hull(temporal)
                total = _total_tonnes(temporal)
                if hull is None or hull.get("type") != "Polygon" or total is None:
                    continue
                group_number += 1
                group_id = f"G-{group_number:02d}"
                nearest = [p.get("nearest_buyer_km") for p in temporal if p.get("nearest_buyer_km") is not None]
                output.append({
                    "id": group_id,
                    "name": f"{district} {group_number:02d}",
                    "plot_ids": [p["id"] for p in temporal],
                    "total_tonnes": total,
                    "crop": temporal[0]["crop"],
                    "harvest_window": [min(dates).isoformat(), max(dates).isoformat()],
                    "centroid": [sum(p[0] for p in centroids) / len(centroids), sum(p[1] for p in centroids) / len(centroids)],
                    "nearest_buyer_km": min(nearest) if nearest else None,
                    "status": "forming",
                    "hull": hull,
                    "plan": None,
                    "requests": [],
                })
    return output
