"""Build the offline Takhli demo seed.

OSM farm polygons are used when Overpass is reachable. This first version uses
labelled SAMPLE NDVI/imagery/fire fallbacks when the corresponding data source
is unavailable; it never presents fallback pixels as satellite observations.
Run from ``backend/``. Heavy imagery processing can be added behind the same
output schema without changing API consumers.
"""

from __future__ import annotations

import argparse
import base64
import json
import math
import random
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from pyproj import Transformer
from shapely.geometry import Polygon, shape, mapping
from shapely.ops import transform as transform_geometry

RAI_M2 = 1600.0
OVERPASS_URL = "https://overpass-api.de/api/interpreter"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"


def http_json(url: str, *, data: bytes | None = None, timeout: int = 25) -> Any:
    request = Request(url, data=data, headers={"User-Agent": "FangFah-demo-seed/0.1"})
    with urlopen(request, timeout=timeout) as response:
        return json.load(response)


def make_transformers(center_lon: float, center_lat: float):
    # The pilot is in UTM zone 47N (EPSG:32647), as specified for Takhli.
    forward = Transformer.from_crs("EPSG:4326", "EPSG:32647", always_xy=True)
    inverse = Transformer.from_crs("EPSG:32647", "EPSG:4326", always_xy=True)
    center_x, center_y = forward.transform(center_lon, center_lat)
    return forward, inverse, center_x, center_y


def geo_bounds(inverse: Transformer, x0: float, y0: float, size_m: float) -> list[float]:
    half = size_m / 2
    corners = [inverse.transform(x, y) for x, y in (
        (x0 - half, y0 - half), (x0 + half, y0 - half),
        (x0 + half, y0 + half), (x0 - half, y0 + half),
    )]
    xs, ys = zip(*corners)
    return [min(xs), min(ys), max(xs), max(ys)]


def osm_farmland(bounds: list[float]) -> list[Polygon]:
    west, south, east, north = bounds
    query = f"""[out:json][timeout:20];
    (way[landuse=farmland]({south},{west},{north},{east});
     relation[landuse=farmland]({south},{west},{north},{east}););
    out geom;"""
    try:
        payload = http_json(OVERPASS_URL, data=urlencode({"data": query}).encode(), timeout=30)
    except Exception as exc:
        print(f"Overpass unavailable; generating SAMPLE plot polygons ({exc})")
        return []

    polygons: list[Polygon] = []
    for element in payload.get("elements", []):
        coords: list[tuple[float, float]] = []
        if element.get("type") == "way":
            coords = [(p["lon"], p["lat"]) for p in element.get("geometry", [])]
        elif element.get("type") == "relation":
            # Use the outer member with the most vertices; do not split farms.
            outers = [m.get("geometry", []) for m in element.get("members", [])
                      if m.get("role") == "outer" and m.get("geometry")]
            if outers:
                coords = [(p["lon"], p["lat"]) for p in max(outers, key=len)]
        if len(coords) >= 4:
            try:
                polygon = Polygon(coords)
                if polygon.is_valid and not polygon.is_empty:
                    polygons.append(polygon)
            except Exception:
                continue
    return polygons


def area_rai(poly: Polygon, forward: Transformer) -> float:
    projected = transform_geometry(forward.transform, poly)
    return projected.area / RAI_M2


def sample_polygons(center_x: float, center_y: float, size_m: float, count: int,
                    rng: random.Random) -> list[Polygon]:
    """Make deterministic rectangular placeholder plots within the tile."""
    half = size_m * 0.46
    cols = 8
    rows = math.ceil(count / cols)
    dx, dy = (2 * half / cols), (2 * half / rows)
    plots = []
    for i in range(count):
        col, row = i % cols, i // cols
        cx = center_x - half + (col + 0.5) * dx
        cy = center_y + half - (row + 0.5) * dy
        rai = rng.uniform(8.0, 45.0)
        width = rng.uniform(130.0, 210.0)
        height = rai * RAI_M2 / width
        plots.append(Polygon([
            (cx-width/2, cy-height/2), (cx+width/2, cy-height/2),
            (cx+width/2, cy+height/2), (cx-width/2, cy+height/2),
        ]))
    return plots


def projected_to_geo(poly: Polygon, inverse: Transformer) -> Polygon:
    return transform_geometry(inverse.transform, poly)


def geocode(query: str) -> tuple[float, float] | None:
    try:
        result = http_json(NOMINATIM_URL + "?" + urlencode({"q": query, "format": "jsonv2", "limit": 1}))
        if result:
            return float(result[0]["lon"]), float(result[0]["lat"])
    except Exception:
        pass
    return None


def buyer_seeds(center_lon: float, center_lat: float) -> list[dict[str, Any]]:
    ktis_geocoded = geocode("Kaset Thai sugar mill Nong Pho Takhli Thailand")
    nbc_geocoded = geocode("Nakhon Sawan Biocomplex Takhli Thailand")
    ktbp_geocoded = geocode("Kaset Thai Bio Power Nakhon Sawan Thailand")
    ktis = ktis_geocoded or (center_lon, center_lat)
    nbc = nbc_geocoded or (center_lon, center_lat)
    ktbp = ktbp_geocoded or (center_lon, center_lat)
    return [
        {"id": "B-KTIS", "name": "KTIS (Kaset Thai) sugar mill, Nong Pho, Takhli",
         "kind": "sugar_mill", "lnglat": list(ktis), "crops": ["sugarcane"],
         "price_baht_per_t": {"sugarcane": 900},
         "source": "Real location; 900 baht/t is a market reference, not a KTIS quote",
         "location_source": "geocoded" if ktis_geocoded else "approx"},
        {"id": "B-KTBP", "name": "Kaset Thai Bio Power (52.5 MW biomass plant)",
         "kind": "biomass_plant", "lnglat": list(ktbp), "crops": ["sugarcane", "rice", "maize"],
         "price_baht_per_t": {"sugarcane": 900, "rice": 1250, "maize": 600},
         "source": "Real plant; maize price SAMPLE", "location_source": "geocoded" if ktbp_geocoded else "approx"},
        {"id": "B-NBC", "name": "Nakhon Sawan Biocomplex (85 MW biomass power), Takhli",
         "kind": "biomass_plant", "lnglat": list(nbc),
         "crops": ["sugarcane", "rice", "maize", "cassava"],
         "price_baht_per_t": {"sugarcane": 900, "rice": 1250, "maize": 600, "cassava": 500},
         "source": "Real complex; maize and cassava prices SAMPLE",
         "location_source": "geocoded" if nbc_geocoded else "approx"},
        {"id": "B-DEMO", "name": "Demo Mill", "kind": "sugar_mill",
         "lnglat": [center_lon, center_lat], "crops": ["sugarcane", "rice", "maize", "cassava"],
         "price_baht_per_t": {"sugarcane": 900, "rice": 1250, "maize": 600, "cassava": 500},
         "source": "SAMPLE", "location_source": "approx"},
    ]


def sample_ndvi(crop: str) -> list[dict[str, float | str]]:
    # 12 deterministic monthly placeholders. These are not remote sensing data.
    template = {
        "sugarcane": [0.52, 0.61, 0.66, 0.64, 0.62, 0.58, 0.54, 0.51, 0.48, 0.39, 0.31, 0.42],
        "rice":      [0.25, 0.31, 0.64, 0.71, 0.32, 0.27, 0.62, 0.68, 0.33, 0.26, 0.29, 0.30],
        "maize":     [0.24, 0.24, 0.25, 0.34, 0.56, 0.67, 0.61, 0.39, 0.27, 0.24, 0.24, 0.24],
        "cassava":   [0.40, 0.46, 0.51, 0.55, 0.58, 0.60, 0.61, 0.60, 0.57, 0.53, 0.48, 0.44],
    }.get(crop, [0.30] * 12)
    return [{"month": f"{year}-{month:02d}", "ndvi": value}
            for (year, month), value in zip(
                [(2025, m) for m in range(11, 13)] + [(2026, m) for m in range(1, 11)],
                template,
            )]


def write_placeholder_png(path: Path) -> None:
    # One-pixel PNG. `png_url` stays null so the app cannot mistake this for imagery.
    path.write_bytes(base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5WQAAAAASUVORK5CYII="
    ))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--center-lat", type=float, required=True)
    parser.add_argument("--center-lon", type=float, required=True)
    parser.add_argument("--size-km", type=float, default=10)
    parser.add_argument("--start", default="2025-10-01")
    parser.add_argument("--end", default="2026-10-31")
    parser.add_argument("--max-cloud", type=float, default=20)
    parser.add_argument("--out", type=Path, default=Path("seed"))
    args = parser.parse_args()
    started = time.monotonic()
    out: Path = args.out
    out.mkdir(parents=True, exist_ok=True)

    forward, inverse, cx, cy = make_transformers(args.center_lon, args.center_lat)
    size_m = args.size_km * 1000
    bounds = geo_bounds(inverse, cx, cy, size_m)
    tile = {"bounds": bounds, "district": "Takhli", "province": "Nakhon Sawan",
            "imagery_date": None, "png_url": None, "source": "SAMPLE"}
    (out / "tile.json").write_text(json.dumps(tile, ensure_ascii=False, indent=2), encoding="utf-8")

    candidates = []
    for geo_poly in osm_farmland(bounds):
        projected = transform_geometry(forward.transform, geo_poly)
        rai = projected.area / RAI_M2
        if 5 <= rai <= 60:
            candidates.append((projected, "OSM"))
    rng = random.Random(f"fangfah:{args.center_lat:.5f}:{args.center_lon:.5f}")
    if len(candidates) < 30:
        needed = min(50, 30 - len(candidates))
        candidates.extend((poly, "SAMPLE") for poly in sample_polygons(cx, cy, size_m, needed, rng))
    candidates = candidates[:50]
    candidates.sort(key=lambda item: (item[0].centroid.x, -item[0].centroid.y))

    # Put the two demo plots near the pilot tile centre and mark their geometry
    # SAMPLE because no locally reviewed plot boundary has been supplied yet.
    def demo_rect(x: float, y: float, rai: float) -> Polygon:
        width = 400.0
        height = rai * RAI_M2 / width
        return Polygon([(x-width/2, y-height/2), (x+width/2, y-height/2),
                        (x+width/2, y+height/2), (x-width/2, y+height/2)])

    while len(candidates) < 21:
        candidates.extend((poly, "SAMPLE") for poly in sample_polygons(cx, cy, size_m, 21-len(candidates), rng))
        candidates.sort(key=lambda item: (item[0].centroid.x, -item[0].centroid.y))
    candidates[13] = (demo_rect(cx, cy, 20), "SAMPLE")
    candidates[20] = (demo_rect(cx + 800, cy + 200, 20), "SAMPLE")

    from app.estimator import estimate

    crops = ["sugarcane", "rice", "maize", "cassava", "unknown"]
    features = []
    for idx, (projected, geometry_source) in enumerate(candidates, start=1):
        plot_id = f"NS-{idx:03d}"
        if plot_id in {"NS-014", "NS-021"}:
            crop = "sugarcane"
        else:
            crop = crops[(idx * 13 + 7) % 5]
        area = 20.0 if plot_id in {"NS-014", "NS-021"} else round(projected.area / RAI_M2, 2)
        # Crop assignment and imagery are placeholders in this first pipeline;
        # area-derived estimate records therefore retain SAMPLE provenance.
        source = "SAMPLE"
        # Contract amendment: unknown crop means there is no defensible factor,
        # so leave the estimate absent instead of applying invented numbers.
        est = None if crop == "unknown" else estimate(crop, area, source=source).model_dump()
        props: dict[str, Any] = {
            "id": plot_id, "crop": crop, "crop_confidence": 0.0,
            "crop_override": plot_id in {"NS-014", "NS-021"}, "area_rai": area,
            "status": "listed" if plot_id == "NS-021" else "estimated",
            "group_id": None,
            "harvest": {"declared": "2027-01-18" if plot_id == "NS-021" else None,
                        "satellite": None},
            "ndvi_series": sample_ndvi(crop), "fire_check": None, "photo_check": None,
            "owner_alias": "Farmer B" if plot_id == "NS-021" else None,
            "listed_at": None, "est": est, "source": "SAMPLE",
        }
        features.append({"type": "Feature", "geometry": mapping(projected_to_geo(projected, inverse)),
                         "properties": props})

    collection = {"type": "FeatureCollection", "features": features}
    (out / "plots.geojson").write_text(json.dumps(collection, ensure_ascii=False), encoding="utf-8")
    (out / "buyers.json").write_text(
        json.dumps(buyer_seeds(args.center_lon, args.center_lat), ensure_ascii=False, indent=2), encoding="utf-8")
    (out / "hotspots.json").write_text("[]\n", encoding="utf-8")
    write_placeholder_png(out / "tile_s2.png")
    print(f"Wrote {len(features)} plots; all NDVI/fire/imagery are SAMPLE or unavailable; "
          f"elapsed={time.monotonic() - started:.1f}s")


if __name__ == "__main__":
    main()
