# Multilingual Translator (English • Ateso • Runyankole • Kiswahili)

A React Native (Expo) mobile application powered by a Python FastAPI backend integrating Sunbird AI API v2.1 (`sunflower-9b` translation, `faster-whisper-51-african-languages` ASR, `sunbird-orpheus-tts`, and `language_id`).

## Structure
- `services/api/` — FastAPI gateway, Sunbird AI adapter, Redis cache
- `apps/mobile/` — React Native (TypeScript) Expo app with offline SQLite history
- `infra/` — Docker Compose setup (`api` + `redis`)

## Quick Start (Backend)
```bash
cd services/api
cp .env.example .env   # add your SUNBIRD_AUTH_TOKEN
python3 -m venv .venv && source .venv/bin/activate
pip install -e .
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
