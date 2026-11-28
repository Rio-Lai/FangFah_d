"""Parse farmer messages into the fixed listing-draft schema."""

import json
from datetime import date
from typing import Any, Literal, TypedDict

from app.ai.client import create_response

Crop = Literal["sugarcane", "rice", "maize", "cassava", "unknown"]
Method = Literal["fresh", "burnt", "combine", "hand", "unknown"]


class FarmerTextFields(TypedDict):
    crop: Crop
    rai: float | None
    harvest_date: str | None
    method: Method


SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "crop": {"type": "string", "enum": ["sugarcane", "rice", "maize", "cassava", "unknown"]},
        "rai": {"type": ["number", "null"]},
        "harvest_date": {"type": ["string", "null"]},
        "method": {"type": "string", "enum": ["fresh", "burnt", "combine", "hand", "unknown"]},
    },
    "required": ["crop", "rai", "harvest_date", "method"],
    "additionalProperties": False,
}

_SYSTEM = """Extract only facts explicitly stated by the farmer. Return the required JSON schema.
Understand Thai and English crop names and harvest methods. Thai month abbreviations include
ม.ค. Jan, ก.พ. Feb, มี.ค. Mar, เม.ย. Apr, พ.ค. May, มิ.ย. Jun, ก.ค. Jul, ส.ค. Aug,
ก.ย. Sep, ต.ค. Oct, พ.ย. Nov, ธ.ค. Dec. Convert Buddhist Era years to Gregorian by subtracting 543.
If a date has no year, choose its next occurrence relative to the supplied current date. If crop,
area, date, or method is not explicit, use unknown or null as appropriate. Never infer area."""


async def parse_farmer_text(text: str, *, today: date | None = None) -> FarmerTextFields:
    """Parse a Thai/English farmer message; raises ValueError for invalid model output."""
    normalized = text.strip()
    if not normalized or len(normalized) > 1200:
        raise ValueError("Farmer message must contain 1 to 1200 characters")
    current = (today or date.today()).isoformat()
    prompt = f"Current date (Gregorian): {current}\nFarmer message:\n{normalized}"
    raw, _ = await create_response(
        [
            {"role": "system", "content": _SYSTEM},
            {"role": "user", "content": prompt},
        ],
        max_output_tokens=200,
        text_format={"type": "json_schema", "name": "farmer_fields", "schema": SCHEMA, "strict": True},
    )
    try:
        data = json.loads(raw)
        crop, method = data["crop"], data["method"]
        rai, harvest = data["rai"], data["harvest_date"]
        if crop not in {"sugarcane", "rice", "maize", "cassava", "unknown"}:
            raise ValueError("invalid crop")
        if method not in {"fresh", "burnt", "combine", "hand", "unknown"}:
            raise ValueError("invalid method")
        if rai is not None and (isinstance(rai, bool) or not isinstance(rai, (int, float)) or rai <= 0):
            raise ValueError("invalid rai")
        if harvest is not None:
            date.fromisoformat(harvest)
        return {"crop": crop, "rai": rai, "harvest_date": harvest, "method": method}
    except (json.JSONDecodeError, KeyError, TypeError) as exc:
        raise ValueError("Could not parse farmer message") from exc
