"""Small server-side wrapper for the OpenAI Responses API."""

import asyncio
from typing import Any

from openai import AsyncOpenAI

from app.config import get_settings


class AIUnavailable(RuntimeError):
    """Raised when the AI service cannot safely process a request."""


async def create_response(
    input_items: list[dict[str, Any]],
    *,
    max_output_tokens: int = 600,
    text_format: dict[str, Any] | None = None,
) -> tuple[str, str]:
    settings = get_settings()
    if not settings.openai_api_key:
        raise AIUnavailable("Assistant is not configured: set OPENAI_API_KEY in backend/.env")

    models = [settings.openai_model]
    if settings.openai_fallback_model and settings.openai_fallback_model not in models:
        models.append(settings.openai_fallback_model)

    for index, model in enumerate(models):
        client = AsyncOpenAI(api_key=settings.openai_api_key, timeout=10.0, max_retries=0)
        try:
            request: dict[str, Any] = {
                "model": model,
                "input": input_items,
                "max_output_tokens": max_output_tokens,
                "reasoning": {"effort": "low"},
            }
            if text_format is not None:
                request["text"] = {"format": text_format}
            response = await asyncio.wait_for(
                client.responses.create(**request),
                timeout=10.0,
            )
            return response.output_text, model
        except Exception as exc:
            # Only try the configured alternate for a model availability error.
            error_text = str(exc).lower()
            model_missing = "model" in error_text and any(term in error_text for term in ("not found", "does not exist", "not available"))
            if index == 0 and len(models) > 1 and model_missing:
                continue
            raise AIUnavailable("Assistant request failed") from exc
        finally:
            await client.close()

    raise AIUnavailable("No configured model is available")
