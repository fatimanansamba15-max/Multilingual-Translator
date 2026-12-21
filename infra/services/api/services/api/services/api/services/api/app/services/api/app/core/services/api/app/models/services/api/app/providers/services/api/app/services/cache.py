import hashlib
import json
from typing import Optional
import redis.asyncio as redis
from app.core.config import settings


class TranslationCache:
    def __init__(self) -> None:
        self._client: Optional[redis.Redis] = None

    async def connect(self) -> None:
        try:
            self._client = redis.from_url(settings.redis_url, decode_responses=True)
            await self._client.ping()
        except Exception:
            # Degrade gracefully if Redis is unavailable in local dev
            self._client = None

    @staticmethod
    def make_key(text: str, target_lang: str, source_lang: Optional[str]) -> str:
        normalized = " ".join(text.strip().split())
        raw = f"v2.1|{source_lang or 'auto'}|{target_lang}|{normalized}"
        return "tr:" + hashlib.sha256(raw.encode("utf-8")).hexdigest()

    async def get(self, key: str) -> Optional[dict]:
        if not self._client:
            return None
        val = await self._client.get(key)
        return json.loads(val) if val else None

    async def set(self, key: str, value: dict) -> None:
        if not self._client:
            return
        await self._client.setex(key, settings.cache_ttl_seconds, json.dumps(value))


cache = TranslationCache()
