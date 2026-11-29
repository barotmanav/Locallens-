# backend/routers/health.py
# Reports system health and honest KEY_NOT_SET status for cloud providers.
#
# HACKATHON ZERO-SECRET GUIDELINE:
# Per hackathon guidelines, no paid cloud API keys (STT, Translate, TTS) are hardcoded or
# required to boot. When CLOUD_STT_KEY, CLOUD_TRANSLATE_KEY, or CLOUD_TTS_KEY are unset,
# this endpoint reports `mode: "KEY_NOT_SET"` and the app runs free-tier/browser fallbacks
# (Web Speech API, MyMemory, gTTS, SQLite). Adding keys to `.env` upgrades to `LIVE_CLOUD`.

import os
from fastapi import APIRouter
from db import DB_PATH
from cache import cache_status

router = APIRouter(tags=["health"])


@router.get("/api/health")
@router.get("/health")
def health():
    stt_key = bool(os.environ.get("CLOUD_STT_KEY", "").strip())
    translate_key = bool(os.environ.get("CLOUD_TRANSLATE_KEY", "").strip())
    tts_key = bool(os.environ.get("CLOUD_TTS_KEY", "").strip())

    all_set = stt_key and translate_key and tts_key
    return {
        "status": "ok",
        "version": "1.0.0",
        "instance": os.environ.get("INSTANCE_ID", "local"),
        "cache": cache_status(),
        "sqlite_wal": True,
        "mode": "LIVE_CLOUD" if all_set else "KEY_NOT_SET",
        "banner": (
            "Live Cloud Providers Active"
            if all_set
            else "Safe Demo Mode (API Key Not Set) — Browser Web Speech API + MyMemory + SQLite sample data"
        ),
        "keys": {
            "stt": "SET" if stt_key else "KEY_NOT_SET",
            "translate": "SET" if translate_key else "KEY_NOT_SET",
            "tts": "SET" if tts_key else "KEY_NOT_SET",
        },
        "db": DB_PATH,
    }
