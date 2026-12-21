from typing import Optional
import httpx
from fastapi import HTTPException
from app.core.config import settings


class SunbirdClient:
    """Async adapter for Sunbird AI API v2.1."""

    def __init__(self) -> None:
        self.base_url = settings.sunbird_api_base_url.rstrip("/")
        self.headers = {
            "Authorization": f"Bearer {settings.sunbird_auth_token}",
            "Accept": "application/json",
        }

    def _check_token(self) -> None:
        if not settings.sunbird_auth_token:
            raise HTTPException(
                status_code=500,
                detail="SUNBIRD_AUTH_TOKEN is not configured on the server.",
            )

    async def translate(
        self,
        text: str,
        target_language: str,
        source_language: Optional[str] = None,
    ) -> dict:
        self._check_token()
        payload: dict = {"text": text, "target_language": target_language}
        if source_language:
            payload["source_language"] = source_language

        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                f"{self.base_url}/tasks/translate",
                headers={**self.headers, "Content-Type": "application/json"},
                json=payload,
            )
        if resp.status_code >= 400:
            raise HTTPException(status_code=resp.status_code, detail=resp.text)
        return resp.json()

    async def detect_language(self, text: str) -> dict:
        self._check_token()
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{self.base_url}/tasks/language_id",
                headers={**self.headers, "Content-Type": "application/json"},
                json={"text": text},
            )
        if resp.status_code >= 400:
            raise HTTPException(status_code=resp.status_code, detail=resp.text)
        return resp.json()

    async def transcribe(
        self,
        audio_bytes: bytes,
        filename: str,
        content_type: str,
        language: str,
        timestamps: bool = False,
    ) -> dict:
        """
        Sunbird v2.1 ASR requires an explicit ISO 639-3 language code.
        """
        self._check_token()
        files = {"audio": (filename, audio_bytes, content_type or "audio/m4a")}
        data = {"language": language, "timestamps": str(timestamps).lower()}

        async with httpx.AsyncClient(timeout=90.0) as client:
            resp = await client.post(
                f"{self.base_url}/tasks/audio/transcriptions",
                headers=self.headers,
                files=files,
                data=data,
            )
        if resp.status_code >= 400:
            raise HTTPException(status_code=resp.status_code, detail=resp.text)
        return resp.json()

    async def synthesize_speech(
        self,
        text: str,
        language: str,
        voice: Optional[str] = None,
    ) -> dict:
        """
        Sunbird v2.1 Orpheus TTS uses named speakers scoped by language.
        """
        self._check_token()
        resolved_voice = voice or settings.supported_languages[language]["default_voice"]
        payload = {
            "text": text,
            "language": language,
            "voice": resolved_voice,
            "response_mode": "url",
        }
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                f"{self.base_url}/tasks/audio/speech",
                headers={**self.headers, "Content-Type": "application/json"},
                json=payload,
            )
        if resp.status_code >= 400:
            raise HTTPException(status_code=resp.status_code, detail=resp.text)
        return resp.json()

    async def list_voices(self, language: Optional[str] = None) -> dict:
        self._check_token()
        params = {"language": language} if language else {}
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(
                f"{self.base_url}/tasks/voice/speakers",
                headers=self.headers,
                params=params,
            )
        if resp.status_code >= 400:
            raise HTTPException(status_code=resp.status_code, detail=resp.text)
        return resp.json()
