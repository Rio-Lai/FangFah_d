"""Small LINE Messaging API client; credentials are read from server settings."""

import base64
import hashlib
import hmac

import httpx

from app.config import get_settings

API_BASE = "https://api.line.me/v2/bot"
DATA_BASE = "https://api-data.line.me/v2/bot"


def verify_signature(body: bytes, signature: str | None) -> bool:
    secret = get_settings().line_channel_secret
    if not secret or not signature:
        return False
    digest = hmac.new(secret.encode(), body, hashlib.sha256).digest()
    return hmac.compare_digest(base64.b64encode(digest).decode(), signature)


class LineClient:
    def __init__(self) -> None:
        token = get_settings().line_channel_access_token
        if not token:
            raise RuntimeError("LINE_CHANNEL_ACCESS_TOKEN is not configured")
        self.headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}

    async def _post(self, path: str, payload: dict, *, data_api: bool = False) -> dict:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post((DATA_BASE if data_api else API_BASE) + path, headers=self.headers, json=payload)
            response.raise_for_status()
            return response.json() if response.content else {}

    async def reply(self, reply_token: str, messages: list[dict]) -> dict:
        return await self._post("/message/reply", {"replyToken": reply_token, "messages": messages})

    async def push(self, user_id: str, messages: list[dict]) -> dict:
        return await self._post("/message/push", {"to": user_id, "messages": messages})

    async def loading(self, user_id: str, seconds: int = 20) -> dict:
        return await self._post("/chat/loading/start", {"chatId": user_id, "loadingSeconds": seconds})

    async def get_image(self, message_id: str) -> bytes:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(f"{DATA_BASE}/message/{message_id}/content", headers=self.headers)
            response.raise_for_status()
            return response.content
