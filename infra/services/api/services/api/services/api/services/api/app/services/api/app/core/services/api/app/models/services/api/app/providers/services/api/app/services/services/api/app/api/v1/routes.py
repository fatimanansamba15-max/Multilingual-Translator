from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from app.core.config import settings
from app.models.schemas import (
    DetectRequest,
    DetectResponse,
    LangCode,
    SpeechToTextResponse,
    TextToSpeechRequest,
    TextToSpeechResponse,
    TranslateRequest,
    TranslateResponse,
)
from app.providers.sunbird import SunbirdClient
from app.services.cache import cache

router = APIRouter(prefix="/v1", tags=["v1"])
sunbird = SunbirdClient()


@router.get("/languages")
async def get_languages():
    return {
        "languages": [
            {"code": code, **meta}
            for code, meta in settings.supported_languages.items()
        ]
    }


@router.post("/translate", response_model=TranslateResponse)
async def translate_text(req: TranslateRequest):
    if req.source_language and req.source_language == req.target_language:
        raise HTTPException(
            status_code=400,
            detail="source_language and target_language must be different.",
        )

    cache_key = cache.make_key(req.text, req.target_language, req.source_language)
    cached = await cache.get(cache_key)
    if cached:
        return TranslateResponse(**cached, cached=True)

    result = await sunbird.translate(
        text=req.text,
        target_language=req.target_language,
        source_language=req.source_language,
    )
    output = result.get("output") or result
    payload = {
        "translated_text": output.get("translated_text", ""),
        "source_language": output.get("source_language") or req.source_language or "auto",
        "target_language": output.get("target_language") or req.target_language,
        "usage": result.get("usage"),
    }
    await cache.set(cache_key, payload)
    return TranslateResponse(**payload, cached=False)


@router.post("/detect", response_model=DetectResponse)
async def detect_language(req: DetectRequest):
    result = await sunbird.detect_language(req.text)
    return DetectResponse(
        language=result.get("language"),
        confidence=result.get("confidence"),
        raw=result,
    )


@router.post("/stt", response_model=SpeechToTextResponse)
async def speech_to_text(
    audio: UploadFile = File(...),
    language: LangCode = Form(...),
    timestamps: bool = Form(False),
):
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio upload.")

    result = await sunbird.transcribe(
        audio_bytes=audio_bytes,
        filename=audio.filename or "recording.m4a",
        content_type=audio.content_type or "audio/m4a",
        language=language,
        timestamps=timestamps,
    )
    return SpeechToTextResponse(
        text=result.get("audio_transcription") or result.get("text", ""),
        language=language,
        duration_seconds=result.get("duration_seconds"),
        segments=result.get("segments"),
    )


@router.post("/tts", response_model=TextToSpeechResponse)
async def text_to_speech(req: TextToSpeechRequest):
    result = await sunbird.synthesize_speech(
        text=req.text,
        language=req.language,
        voice=req.voice,
    )
    return TextToSpeechResponse(
        audio_url=result.get("audio_url", ""),
        voice=result.get("voice") or req.voice or settings.supported_languages[req.language]["default_voice"],
        language=req.language,
        expires_at=result.get("audio_url_expires_at"),
        duration_seconds=result.get("duration_seconds"),
    )


@router.get("/voices")
async def list_voices(language: Optional[LangCode] = None):
    return await sunbird.list_voices(language=language)
