"""Area-based residue, energy, and indicative value estimates.

Energy is calculated from plot area and the spec's crop factors. This module
never estimates quantities from imagery or farmer photos.
"""

from dataclasses import dataclass
from math import isfinite

from app.models import Estimate, RangeValue


@dataclass(frozen=True)
class CropFactors:
    residue_t_per_rai: float
    share_collected: float
    heating_value_mj_per_kg: float
    price_baht_per_t: float
    price_source: str
    sample: bool = False


CROP_FACTORS: dict[str, CropFactors] = {
    "sugarcane": CropFactors(
        residue_t_per_rai=2.4,
        share_collected=0.5,
        heating_value_mj_per_kg=15,
        price_baht_per_t=900,
        price_source="Mitr Phol cane-leaf buying scheme (2024/25)",
    ),
    "rice": CropFactors(
        residue_t_per_rai=0.4,
        share_collected=0.5,
        heating_value_mj_per_kg=14,
        price_baht_per_t=1250,
        price_source="Indicative bale market; Thai news reports (2025–26)",
    ),
    "maize": CropFactors(
        residue_t_per_rai=1.5,
        share_collected=0.5,
        heating_value_mj_per_kg=16,
        price_baht_per_t=600,
        price_source="SAMPLE — no published price found",
        sample=True,
    ),
    "cassava": CropFactors(
        residue_t_per_rai=1.0,
        share_collected=0.5,
        heating_value_mj_per_kg=17,
        price_baht_per_t=500,
        price_source="SAMPLE — no published price or residue factor found",
        sample=True,
    ),
}

RANGE_FACTOR_LOW = 0.7
RANGE_FACTOR_HIGH = 1.3
ELECTRIC_EFFICIENCY = 0.25
GJ_PER_MWH = 3.6


def _as_range(mid: float) -> RangeValue:
    """Return the spec's ±30% interval without display rounding."""
    return RangeValue(
        low=mid * RANGE_FACTOR_LOW,
        mid=mid,
        high=mid * RANGE_FACTOR_HIGH,
    )


def _number_for_formula(value: float) -> str:
    """Render an integer cleanly while retaining meaningful factor decimals."""
    return f"{value:g}"


def estimate(crop: str, rai: float, *, source: str = "SATELLITE") -> Estimate | None:
    """Calculate an estimate using plot area and the fixed spec factors.

    Args:
        crop: One of sugarcane, rice, maize, or cassava.
        rai: Plot area in rai (1 rai = 1,600 m²).
        source: Provenance of the plot data. SAMPLE crop factors always force
            the estimate provenance to SAMPLE.

    Raises:
        ValueError: If area is non-positive/non-finite or a non-unknown crop
            has no factor table entry. Unknown crops return None because the
            contract forbids fabricating an estimate for them.
    """
    if not isfinite(rai) or rai <= 0:
        raise ValueError("rai must be a finite number greater than zero")

    if crop == "unknown":
        return None
    factors = CROP_FACTORS.get(crop)
    if factors is None:
        raise ValueError(f"No residue factors are defined for crop: {crop}")

    tonnes_mid = rai * factors.residue_t_per_rai * factors.share_collected
    energy_gj = tonnes_mid * factors.heating_value_mj_per_kg
    mwh_heat = energy_gj / GJ_PER_MWH
    mwh_electric = mwh_heat * ELECTRIC_EFFICIENCY
    baht_mid = tonnes_mid * factors.price_baht_per_t
    formula = (
        f"{_number_for_formula(rai)} rai × "
        f"{_number_for_formula(factors.residue_t_per_rai)} t/rai × "
        f"{_number_for_formula(factors.share_collected * 100)}% = "
        f"{_number_for_formula(tonnes_mid)} t"
    )

    return Estimate(
        tonnes=_as_range(tonnes_mid),
        mwh_electric=mwh_electric,
        mwh_heat=mwh_heat,
        baht=_as_range(baht_mid),
        formula=formula,
        price_baht_per_t=factors.price_baht_per_t,
        price_source=factors.price_source,
        source="SAMPLE" if factors.sample or source == "SAMPLE" else source,
    )


def estimate_for_plot(plot: dict) -> Estimate | None:
    """Estimate a seed/API plot using its crop, area, and source provenance."""
    return estimate(
        crop=plot["crop"],
        rai=float(plot["area_rai"]),
        source=plot.get("source", "SATELLITE"),
    )
