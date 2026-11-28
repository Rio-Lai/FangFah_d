"""Build the offline Takhli demo seed with explicit SAMPLE fallbacks."""

from __future__ import annotations

import argparse
import base64
import json
import math
import os
import random
import sys
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from dotenv import load_dotenv
from pyproj import Transformer
from shapely.geometry import Polygon, box, shape, mapping
from shapely.ops import transform as transform_geometry

# The documented invocation runs this file directly from backend/, where
# Python otherwise puts only backend/scripts on sys.path.
BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))
load_dotenv(BACKEND_ROOT / ".env")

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
                    rng: random.Random,
                    cropland_centers: list[tuple[float, float]] | None = None) -> list[Polygon]:
    """Make deterministic placeholder plots, preferring WorldCover cropland."""
    half = size_m * 0.46
    cols = 8
    rows = math.ceil(count / cols)
    dx, dy = (2 * half / cols), (2 * half / rows)
    centers = list(cropland_centers or [])
    rng.shuffle(centers)
    plots = []
    for i in range(count):
        if i < len(centers):
            cx, cy = centers[i]
        else:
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


def worldcover_cropland_centers(bounds: list[float], tile_clip: Polygon,
                                count: int) -> list[tuple[float, float]]:
    """Choose spaced 10 m ESA WorldCover class-40 pixel centres in the tile.

    This is only used to place clearly labelled SAMPLE plot rectangles; the
    land-cover class does not establish plot boundaries or crop identity.
    """
    try:
        import numpy as np
        import planetary_computer
        import stackstac
        from pystac_client import Client

        catalog = Client.open("https://planetarycomputer.microsoft.com/api/stac/v1",
                             modifier=planetary_computer.sign_inplace)
        items = list(catalog.search(collections=["esa-worldcover"], bbox=bounds).items())
        if not items:
            return []
        cube = stackstac.stack(items, assets=["map"], bounds_latlon=bounds,
                               epsg=32647, resolution=10, chunksize=2048).compute()
        classes = cube.data[0, 0]
        rows, cols = np.where(classes == 40)  # ESA WorldCover class 40 = cropland
        xs = np.asarray(cube.coords["x"].values)
        ys = np.asarray(cube.coords["y"].values)
        margin = 300.0  # keep generated rectangles fully inside the tile
        interior = tile_clip.bounds
        by_cell: dict[tuple[int, int], list[tuple[float, float]]] = {}
        min_x, min_y, _, _ = tile_clip.bounds
        for row, col in zip(rows.tolist(), cols.tolist()):
            x, y = float(xs[col]), float(ys[row])
            if (interior[0] + margin <= x <= interior[2] - margin and
                    interior[1] + margin <= y <= interior[3] - margin):
                cell = (int((x - min_x) // 500), int((y - min_y) // 500))
                by_cell.setdefault(cell, []).append((x, y))
        rng = random.Random(f"worldcover:{bounds}")
        centers = []
        cells = list(by_cell.values())
        rng.shuffle(cells)
        for pixels in cells:
            centers.append(rng.choice(pixels))
            if len(centers) >= count:
                break
        return centers
    except Exception as exc:
        print(f"ESA WorldCover unavailable; remaining SAMPLE plots use tile-grid fallback ({exc})")
        return []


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


def buyer_seeds(center_lon: float, center_lat: float,
                ktis_fallback: tuple[float, float] | None = None) -> list[dict[str, Any]]:
    ktis_geocoded = geocode("Kaset Thai sugar mill Nong Pho Takhli Thailand")
    nbc_geocoded = geocode("Nakhon Sawan Biocomplex Takhli Thailand")
    ktbp_geocoded = geocode("Kaset Thai Bio Power Nakhon Sawan Thailand")
    ktis = ktis_geocoded or ktis_fallback or (center_lon, center_lat)
    nbc = nbc_geocoded or (center_lon, center_lat)
    ktbp = ktbp_geocoded or (center_lon, center_lat)
    return [
        {"id": "B-KTIS", "name": "KTIS (Kaset Thai) sugar mill, Nong Pho, Takhli",
         "kind": "sugar_mill", "lnglat": list(ktis), "crops": ["sugarcane"],
         "price_baht_per_t": {"sugarcane": 900},
         "source": "Real location; 900 baht/t is a market reference, not a KTIS quote" if ktis_geocoded else "SAMPLE location; 900 baht/t is a market reference, not a KTIS quote",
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


def firms_hotspots(bounds: list[float], map_key: str, start: str, end: str) -> list[dict[str, Any]]:
    """Fetch historical VIIRS rows in FIRMS windows of at most five days."""
    if not map_key:
        return []
    from datetime import date, timedelta
    west, south, east, north = bounds
    cursor, stop = date.fromisoformat(start), date.fromisoformat(end)
    rows: list[dict[str, Any]] = []
    while cursor <= stop:
        day_count = min(5, (stop - cursor).days + 1)
        url = (f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{map_key}/"
               f"VIIRS_SNPP_SP/{west},{south},{east},{north}/{day_count}/{cursor.isoformat()}")
        try:
            with urlopen(Request(url, headers={"User-Agent": "FangFah-seed/0.1"}), timeout=30) as response:
                lines = response.read().decode("utf-8-sig").splitlines()
            if lines:
                import csv
                for row in csv.DictReader(lines):
                    rows.append({"lng": float(row["longitude"]), "lat": float(row["latitude"]),
                                 "date": row["acq_date"], "frp": float(row["frp"]) if row.get("frp") else None})
        except Exception as exc:
            print(f"FIRMS unavailable starting {cursor}; using returned partial data ({exc})")
        cursor += timedelta(days=day_count)
    return rows


def satellite_rasters(bounds: list[float], start: str, end: str, max_cloud: float):
    """Load monthly Sentinel-2 NDVI medians and a best-scene RGB raster.

    Returns (monthly arrays, month labels, RGB array, acquisition date), or
    None when the optional remote stack cannot be loaded.
    """
    try:
        import numpy as np
        import planetary_computer
        import stackstac
        from pystac_client import Client
        catalog = Client.open("https://planetarycomputer.microsoft.com/api/stac/v1",
                             modifier=planetary_computer.sign_inplace)
        items = list(catalog.search(collections=["sentinel-2-l2a"], bbox=bounds,
                                    datetime=f"{start}/{end}",
                                    query={"eo:cloud_cover": {"lt": max_cloud}}).items())
        if not items:
            return None
        items.sort(key=lambda item: item.properties.get("eo:cloud_cover", 100))
        items = items[:40]
        cube = stackstac.stack(items, assets=["B04", "B03", "B02", "B08", "SCL"],
                               bounds_latlon=bounds, epsg=4326, resolution=0.0001,
                               chunksize=2048, rescale=True).compute()
        values = cube.data
        band_names = list(cube.coords["band"].values)
        red, green, blue, nir, scl = (values[:, band_names.index(name), :, :] for name in ("B04", "B03", "B02", "B08", "SCL"))
        valid = (scl == 4) | (scl == 5)
        ndvi = np.where(valid & ((nir + red) != 0), (nir - red) / (nir + red), np.nan)
        times = [str(value)[:7] for value in cube.coords["time"].values]
        months = sorted(set(times))
        medians = [np.nanmedian(ndvi[[i for i, month in enumerate(times) if month == key]], axis=0) for key in months]
        best = 0
        rgb = np.stack([red[best], green[best], blue[best]], axis=-1)
        finite = rgb[np.isfinite(rgb)]
        if finite.size:
            lo, hi = np.nanpercentile(finite, [2, 98])
            rgb = np.clip((rgb - lo) / max(hi - lo, 1e-6) * 255, 0, 255).astype("uint8")
        xs, ys = np.asarray(cube.coords["x"].values), np.asarray(cube.coords["y"].values)
        from affine import Affine
        transform = Affine.translation(xs[0] - abs(xs[1] - xs[0]) / 2,
                                       ys[0] + abs(ys[1] - ys[0]) / 2) * Affine.scale(
                                           abs(xs[1] - xs[0]), -abs(ys[1] - ys[0]))
        return medians, months, rgb, str(cube.coords["time"].values[best])[:10], transform
    except Exception as exc:
        print(f"Planetary Computer/Sentinel-2 unavailable; using SAMPLE fallback ({exc})")
        return None


def plot_ndvi_series(poly: Polygon, satellite, crop: str) -> tuple[list[dict[str, float | str]], bool]:
    """Sample 12 monthly tile medians inside a plot or return SAMPLE template."""
    if satellite is not None:
        try:
            import numpy as np
            from rasterio.features import geometry_mask
            medians, months, _, _, transform = satellite
            geo_poly = mapping(poly)
            mask = geometry_mask([geo_poly], out_shape=medians[0].shape, transform=transform, invert=True)
            series = []
            for month, raster in zip(months, medians):
                vals = raster[mask & np.isfinite(raster)]
                if vals.size:
                    series.append({"month": month, "ndvi": float(np.median(vals))})
            if len(series) == 12:
                return series, False
        except Exception as exc:
            print(f"Per-plot NDVI sampling unavailable; using SAMPLE template ({exc})")
    return sample_ndvi(crop), True


def classify_crop(series: list[dict[str, Any]]) -> tuple[str, float, str | None]:
    """Apply the spec's simple annual NDVI curve rules; confidence is heuristic."""
    values = [float(item["ndvi"]) for item in series]
    if len(values) != 12:
        return "unknown", 0.0, None
    # Ordered November-to-October series, indexed by calendar month.
    green = sum(v > 0.5 for v in values)
    cane_drop = any(
        values[i] - values[i + 1] > 0.25 and
        int(series[i]["month"].split("-")[1]) in {12, 1, 2, 3, 4}
        for i in range(len(values) - 1)
    )
    if green >= 8 and cane_drop:
        return "sugarcane", min(0.95, 0.55 + 0.04 * green), _harvest_month(series, values)
    runs = []
    active = []
    for i, v in enumerate(values):
        if v > 0.5:
            active.append(i)
        elif active:
            runs.append(active); active = []
    if active:
        runs.append(active)
    rice_runs = [run for run in runs if 1 <= len(run) <= 4]
    if len(rice_runs) == 2:
        return "rice", 0.75, _harvest_month(series, values)
    maize_runs = [run for run in runs if 3 <= len(run) <= 4 and
                  all(5 <= int(series[i]["month"].split("-")[1]) <= 10 for i in run)]
    if len(maize_runs) == 1:
        return "maize", 0.7, _harvest_month(series, values)
    soft_runs = [run for run in runs if 8 <= len(run) <= 12]
    if soft_runs and max(values) < 0.7:
        return "cassava", 0.6, _harvest_month(series, values)
    return "unknown", 0.0, None


def _harvest_month(series: list[dict[str, Any]], values: list[float]) -> str | None:
    peak = max(range(len(values)), key=values.__getitem__)
    for index in range(peak + 1, len(values)):
        if values[peak] - values[index] > 0.25:
            year, month = map(int, series[index]["month"].split("-"))
            return f"{year:04d}-{month:02d}-15"
    return None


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
    satellite = satellite_rasters(bounds, args.start, args.end, args.max_cloud)
    if satellite is not None:
        _, _, rgb, imagery_date, _ = satellite
        try:
            import numpy as np
            from PIL import Image
            Image.fromarray(np.asarray(rgb)).save(out / "tile_s2.png")
            tile.update(imagery_date=imagery_date, png_url="/seed/tile_s2.png", source="SATELLITE")
        except Exception as exc:
            print(f"Could not write satellite preview; retaining SAMPLE marker ({exc})")

    candidates = []
    tile_clip = box(cx - size_m / 2, cy - size_m / 2, cx + size_m / 2, cy + size_m / 2)
    for geo_poly in osm_farmland(bounds):
        projected = transform_geometry(forward.transform, geo_poly)
        clipped = projected.intersection(tile_clip)
        geometries = list(clipped.geoms) if clipped.geom_type == "MultiPolygon" else [clipped]
        for clipped_poly in geometries:
            if clipped_poly.geom_type != "Polygon" or clipped_poly.is_empty or not clipped_poly.is_valid:
                continue
            rai = clipped_poly.area / RAI_M2
            if 5 <= rai <= 60:
                candidates.append((clipped_poly, "OSM"))
    rng = random.Random(f"fangfah:{args.center_lat:.5f}:{args.center_lon:.5f}")
    if len(candidates) < 30:
        needed = min(50, 30 - len(candidates))
        cropland_centers = worldcover_cropland_centers(bounds, tile_clip, needed)
        if cropland_centers:
            print(f"Placing {len(cropland_centers)} fallback plot centres on ESA WorldCover cropland pixels")
        candidates.extend((poly, "SAMPLE") for poly in sample_polygons(
            cx, cy, size_m, needed, rng, cropland_centers=cropland_centers))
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
    ktis = geocode("Kaset Thai sugar mill Nong Pho Takhli Thailand")
    ktis_is_geocoded = ktis is not None
    if ktis is None:
        # The spec permits an approximate fallback when a buyer cannot be
        # geocoded. Use Takhli town centre as the explicit SAMPLE reference so
        # an unavailable geocoder never prevents an offline demo seed build.
        ktis = geocode("Takhli, Nakhon Sawan, Thailand") or (args.center_lon, args.center_lat)
        print("KTIS geocoding unavailable; placing the SAMPLE mill reference at Takhli town centre/tile centre")
    ktis_x, ktis_y = forward.transform(*ktis)
    dx, dy = cx - ktis_x, cy - ktis_y
    length = math.hypot(dx, dy)
    if length == 0:
        # A deterministic eastward offset keeps the SAMPLE demo plot inside a
        # tile centred on the fallback reference point.
        dx, dy, length = 1.0, 0.0, 1.0
    target_x, target_y = ktis_x + dx / length * 4000, ktis_y + dy / length * 4000
    half = size_m / 2
    if not (cx - half + 250 <= target_x <= cx + half - 250 and
            cy - half + 250 <= target_y <= cy + half - 250):
        raise RuntimeError("Cannot place NS-014 4 km from KTIS inside this tile; adjust --center-lat/--center-lon")
    ns014 = demo_rect(target_x, target_y, 20)
    candidates[13] = (ns014, "SAMPLE")
    # Find an in-tile neighbour exactly 800 m from NS-014; try directions in
    # order toward the tile interior, then the remaining compass directions.
    toward_x, toward_y = cx - target_x, cy - target_y
    toward_length = math.hypot(toward_x, toward_y)
    if toward_length:
        ux, uy = toward_x / toward_length, toward_y / toward_length
    else:
        ux, uy = 1.0, 0.0
    candidates_xy = [
        (target_x + ux * 800, target_y + uy * 800),
        (target_x - ux * 800, target_y - uy * 800),
        (target_x - uy * 800, target_y + ux * 800),
        (target_x + uy * 800, target_y - ux * 800),
    ]
    ns021 = next((demo_rect(x, y, 20) for x, y in candidates_xy
                  if tile_clip.covers(demo_rect(x, y, 20)) and ns014.distance(demo_rect(x, y, 20)) <= 2000), None)
    if ns021 is None:
        raise RuntimeError("Cannot place NS-021 fully inside tile within 2 km of NS-014; adjust tile center or size")
    candidates[20] = (ns021, "SAMPLE")
    from math import radians, sin, cos, asin, sqrt
    def distance_km(a: tuple[float, float], b: tuple[float, float]) -> float:
        lon1, lat1, lon2, lat2 = map(radians, (a[0], a[1], b[0], b[1]))
        dlon, dlat = lon2 - lon1, lat2 - lat1
        h = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
        return 6371.0 * 2 * asin(sqrt(h))

    from app.estimator import estimate

    crops = ["sugarcane", "rice", "maize", "cassava", "unknown"]
    features = []
    for idx, (projected, geometry_source) in enumerate(candidates, start=1):
        plot_id = f"NS-{idx:03d}"
        if plot_id in {"NS-014", "NS-021"}:
            crop = "sugarcane"
        else:
            crop = crops[(idx * 13 + 7) % 5]
        geographic = projected_to_geo(projected, inverse)
        demo_distance = distance_km((geographic.centroid.x, geographic.centroid.y), ktis) if ktis_is_geocoded else None
        if plot_id == "NS-014" and demo_distance is not None and not 3 <= demo_distance <= 5:
            print(f"NS-014 distance {demo_distance:.2f} km is outside the 3–5 km demo target; geometry remains SAMPLE")
        series, series_sample = plot_ndvi_series(geographic, satellite, crop)
        if not series_sample and plot_id not in {"NS-014", "NS-021"}:
            crop, confidence, satellite_harvest = classify_crop(series)
        else:
            confidence, satellite_harvest = 0.0, None
        area = 20.0 if plot_id in {"NS-014", "NS-021"} else round(projected.area / RAI_M2, 2)
        # Crop assignment and imagery are placeholders in this first pipeline;
        # area-derived estimate records therefore retain SAMPLE provenance.
        source = "SAMPLE" if series_sample or geometry_source == "SAMPLE" else "SATELLITE"
        # Contract amendment: unknown crop means there is no defensible factor,
        # so leave the estimate absent instead of applying invented numbers.
        est = None if crop == "unknown" else estimate(crop, area, source=source).model_dump()
        props: dict[str, Any] = {
            "id": plot_id, "crop": crop, "crop_confidence": confidence,
            "crop_override": plot_id in {"NS-014", "NS-021"}, "area_rai": area,
            "demo_distance_to_ktis_km": round(demo_distance, 2) if plot_id == "NS-014" and demo_distance is not None else None,
            "status": "listed" if plot_id == "NS-021" else "estimated",
            "group_id": None,
            "harvest": {"declared": "2027-01-18" if plot_id == "NS-021" else None,
                        "satellite": satellite_harvest},
            "ndvi_series": series, "fire_check": None, "photo_check": None,
            "owner_alias": "Farmer B" if plot_id == "NS-021" else None,
            "listed_at": None, "est": est, "source": source,
        }
        features.append({"type": "Feature", "geometry": mapping(geographic),
                         "properties": props})

    collection = {"type": "FeatureCollection", "features": features}
    (out / "buyers.json").write_text(
        json.dumps(buyer_seeds(args.center_lon, args.center_lat, ktis_fallback=ktis), ensure_ascii=False, indent=2), encoding="utf-8")
    west, south, east, north = bounds
    lat_pad, lon_pad = 20 / 111, 20 / (111 * max(0.1, math.cos(math.radians((south + north) / 2))))
    fire_bounds = [west - lon_pad, south - lat_pad, east + lon_pad, north + lat_pad]
    hotspots = firms_hotspots(fire_bounds, os.environ.get("FIRMS_MAP_KEY", ""), "2025-12-01", "2026-04-30")
    for feature in features:
        geom = shape(feature["geometry"])
        center = (geom.centroid.x, geom.centroid.y)
        nearby = [distance_km(center, (h["lng"], h["lat"])) for h in hotspots
                  if distance_km(center, (h["lng"], h["lat"])) <= 0.5]
        feature["properties"]["fire_check"] = ({"checked_at": "2026-04-30", "hotspots_500m": len(nearby),
                                                   "nearest_m": round(min(nearby) * 1000) if nearby else None}
                                                  if os.environ.get("FIRMS_MAP_KEY") else None)
    (out / "hotspots.json").write_text(json.dumps(hotspots, ensure_ascii=False), encoding="utf-8")
    # Fire checks are attached after download, so write the plot layer only
    # once those properties have been populated.
    (out / "plots.geojson").write_text(json.dumps(collection, ensure_ascii=False), encoding="utf-8")
    if tile["source"] == "SAMPLE":
        write_placeholder_png(out / "tile_s2.png")
    (out / "tile.json").write_text(json.dumps(tile, ensure_ascii=False, indent=2), encoding="utf-8")
    sample_plots = sum(f["properties"]["source"] == "SAMPLE" for f in features)
    print(f"Wrote {len(features)} plots; {len(features)-sample_plots} satellite-backed, {sample_plots} SAMPLE; "
          f"elapsed={time.monotonic() - started:.1f}s")


if __name__ == "__main__":
    main()
