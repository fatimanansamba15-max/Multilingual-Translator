from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    sunbird_api_base_url: str = "https://api.sunbird.ai"
    sunbird_auth_token: str = ""
    redis_url: str = "redis://localhost:6379/0"
    cache_ttl_seconds: int = 86400  # 24h for text translations
    cors_origins: list[str] = ["*"]

    # Verified Sunbird v2.1 ISO 639-3 codes & default named Orpheus TTS speakers
    supported_languages: dict[str, dict] = {
        "eng": {"name": "English", "native": "English", "default_voice": "Grace"},
        "teo": {"name": "Ateso", "native": "Ateso", "default_voice": "Apio"},
        "nyn": {"name": "Runyankole", "native": "Runyankore", "default_voice": "Grace"},
        "swa": {"name": "Kiswahili", "native": "Kiswahili", "default_voice": "Rehema"},
    }


settings = Settings()
