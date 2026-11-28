from typing import Any, Literal

from pydantic import BaseModel


class RangeValue(BaseModel):
    low: float
    mid: float
    high: float


class Estimate(BaseModel):
    tonnes: RangeValue
    mwh_electric: float
    mwh_heat: float
    baht: RangeValue
    formula: str
    price_baht_per_t: float | None = None
    price_source: str
    source: str


class PlotProps(BaseModel):
    id: str
    crop: Literal["sugarcane", "rice", "maize", "cassava", "unknown"]
    crop_confidence: float
    area_rai: float
    status: Literal["estimated", "listed", "grouped", "requested", "accepted", "collected"]
    group_id: str | None = None
    harvest: dict[str, str | None]
    ndvi_series: list[dict[str, Any]]
    fire_check: dict[str, Any] | None = None
    photo_check: dict[str, Any] | None = None
    owner_alias: str | None = None
    listed_at: str | None = None
    est: Estimate | None = None
    source: str


class ListRequest(BaseModel):
    plot_id: str
    alias: str
    harvest_declared: str | None = None
    crop: str | None = None
    rai: float | None = None


class ErrorResponse(BaseModel):
    detail: str
