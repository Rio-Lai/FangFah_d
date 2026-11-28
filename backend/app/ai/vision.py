"""Conservative photo check for visible crop residue; never estimates mass."""

import json
import math
from typing import Any, TypedDict

from app.ai.client import create_response


class PhotoCheck(TypedDict):
    crop_guess: str
    residue_present: bool
    looks_burned: bool
    bale_count: int | None
    confidence: float
    note: str


_SYSTEM = """Inspect the supplied farm photo for visible crop residue only. Return JSON with
crop_guess (sugarcane, rice, maize, cassava, or unknown), residue_present (boolean),
looks_burned (boolean), bale_count (integer or null), confidence (0 to 1), and a short note.
Do not estimate weight, tonnage, moisture, energy, price, area, or harvest date. If uncertain,
use unknown/null and low confidence. Do not identify people or infer personal information."""

_TEXT_FORMAT: dict[str, Any] = {
    "type": "json_schema",
    "name": "residue_photo_check",
    "strict": True,
    "schema": {
        "type": "object",
        "properties": {
            "crop_guess": {"type": "string", "enum": ["sugarcane", "rice", "maize", "cassava", "unknown"]},
            "residue_present": {"type": "boolean"},
            "looks_burned": {"type": "boolean"},
            "bale_count": {"type": ["integer", "null"]},
            "confidence": {"type": "number", "minimum": 0, "maximum": 1},
            "note": {"type": "string"},
        },
        "required": ["crop_guess", "residue_present", "looks_burned", "bale_count", "confidence", "note"],
        "additionalProperties": False,
    },
}


async def check_residue_photo(image_data_url: str) -> PhotoCheck:
    """Return a validated visual check from a base64 data URL.

    Raises ValueError for malformed input/model output and AIUnavailable when the
    configured model cannot be reached.
    """
    if not image_data_url.startswith(("data:image/jpeg;base64,", "data:image/png;base64,")):
        raise ValueError("Image must be a JPEG or PNG base64 data URL")
    if len(image_data_url) > 8_000_000:
        raise ValueError("Image is too large")
    raw, _ = await create_response(
        [{"role": "user", "content": [
            {"type": "input_text", "text": _SYSTEM},
            {"type": "input_image", "image_url": image_data_url},
        ]}],
        max_output_tokens=200,
        text_format=_TEXT_FORMAT,
    )
    try:
        data: dict[str, Any] = json.loads(raw)
        crop = data.get("crop_guess", "unknown")
        if crop not in {"sugarcane", "rice", "maize", "cassava", "unknown"}:
            crop = "unknown"
        residue = data["residue_present"]
        burned = data["looks_burned"]
        bale_count = data.get("bale_count")
        confidence = float(data["confidence"])
        note = data.get("note", "")
        if not isinstance(residue, bool) or not isinstance(burned, bool):
            raise ValueError("invalid photo flags")
        if bale_count is not None and (isinstance(bale_count, bool) or not isinstance(bale_count, int) or bale_count < 0):
            raise ValueError("invalid bale count")
        if not math.isfinite(confidence) or not 0 <= confidence <= 1:
            raise ValueError("invalid confidence")
        if not isinstance(note, str):
            raise ValueError("invalid note")
        return {"crop_guess": crop, "residue_present": residue, "looks_burned": burned,
                "bale_count": bale_count, "confidence": confidence, "note": note[:240]}
    except (json.JSONDecodeError, KeyError, TypeError) as exc:
        raise ValueError("Could not check residue photo") from exc
