from typing import Literal, Optional
from pydantic import BaseModel, Field

LangCode = Literal["eng", "teo", "nyn", "swa"]


class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    target_language: LangCode
    source_language: Optional[LangCode] = Field(
        default=None,
        description="Omit to let Sunbird sunflower-9b auto-detect the source language.",
    )


class TranslateResponse(BaseModel):
    translated_text: str
    source_language: str
    target_language: str
    cached: bool = False
    usage: Optional[dict] = None


class DetectRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)


class DetectResponse(BaseModel):
    language: Optional[str] = None
    confidence: Optional[float] = None
    raw: dict


class SpeechToTextResponse(BaseModel):
    text: str
    language: str
    duration_seconds: Optional[float] = None
    segments: Optional[list[dict]] = None


class TextToSpeechRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    language: LangCode
    voice: Optional[str] = Field(
        default=None,
        description="Speaker name scoped by language (e.g., Apio for teo, Grace for eng/nyn, Rehema for swa).",
    )


class TextToSpeechResponse(BaseModel):
    audio_url: str
    voice: str
    language: str
    expires_at: Optional[str] = None
    duration_seconds: Optional[float] = None
