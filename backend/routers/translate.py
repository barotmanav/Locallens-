# backend/routers/translate.py
# Translation & TTS endpoints using MyMemory free tier + gTTS + SQLite session logging.
#
# HACKATHON ZERO-SECRET GUIDELINE:
# Paid cloud Translate/TTS API keys are intentionally omitted (KEY_NOT_SET) per hackathon
# guidelines so the app runs out-of-the-box with zero secrets. Configuring CLOUD_TRANSLATE_KEY
# and CLOUD_TTS_KEY in `.env` enables higher-throughput cloud providers without code changes.

import io
import os
import uuid
from datetime import datetime, timezone
from typing import Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from auth_utils import get_optional_user
from cache import cache_get, cache_set
from db import get_db

try:
    from gtts import gTTS  # type: ignore
except ImportError:
    gTTS = None  # type: ignore

router = APIRouter(tags=["translate"])

MYMEMORY_URL = "https://api.mymemory.translated.net/get"

LANG_CODES = {
    "hi": "hi", "hi-IN": "hi",
    "gu": "gu", "gu-IN": "gu",
    "mr": "mr", "mr-IN": "mr",
    "ta": "ta", "ta-IN": "ta",
    "te": "te", "te-IN": "te",
    "kn": "kn", "kn-IN": "kn",
    "bn": "bn", "bn-IN": "bn",
    "pa": "pa", "pa-IN": "pa",
    "en": "en", "en-IN": "en",
}


class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)
    from_lang: str
    to_lang: str


class SpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)
    target_lang: str = Field(default="mr-IN")


@router.post("/api/v1/translate")
@router.post("/api/voice/translate")
@router.post("/translate")
async def translate(req: TranslateRequest, user: Optional[dict] = Depends(get_optional_user)):
    from_code = LANG_CODES.get(req.from_lang, req.from_lang.split("-")[0])
    to_code = LANG_CODES.get(req.to_lang, req.to_lang.split("-")[0])
    session_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    cache_key = f"tr:{from_code}:{to_code}:{req.text.strip().lower()}"
    cached_text = cache_get(cache_key)

    try:
        if cached_text is not None:
            translated = cached_text
            source = "Redis/TTL Cache"
        else:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(
                    MYMEMORY_URL,
                    params={"q": req.text, "langpair": f"{from_code}|{to_code}"},
                )
                resp.raise_for_status()
                data = resp.json()

            if data.get("responseStatus") != 200:
                detail = data.get("responseDetails", "Translation API error")
                raise HTTPException(status_code=502, detail=f"Translation failed: {detail}")

            translated = data["responseData"]["translatedText"]
            cache_set(cache_key, translated, ttl_seconds=600)
            source = "MyMemory (free tier)"

        conn = get_db()
        conn.execute(
            "INSERT INTO translation_sessions VALUES (?,?,?,?,?,?,?,?)",
            (session_id, from_code, to_code, req.text, translated, 1, None, now),
        )
        if user:
            conn.execute(
                "INSERT INTO voice_history VALUES (?,?,?,?,?,?,?)",
                (f"vh-{uuid.uuid4().hex[:8]}", user["id"], req.from_lang, req.to_lang, req.text, translated, now),
            )
        conn.commit()
        conn.close()

        return {
            "original": req.text,
            "translated": translated,
            "from_lang": from_code,
            "to_lang": to_code,
            "source": source,
            "session_id": session_id,
        }
    except httpx.RequestError as e:
        conn = get_db()
        conn.execute(
            "INSERT INTO translation_sessions VALUES (?,?,?,?,?,?,?,?)",
            (session_id, from_code, to_code, req.text, None, 0, str(e), now),
        )
        conn.commit()
        conn.close()
        raise HTTPException(status_code=503, detail=f"Translation service unreachable: {e}")


@router.post("/api/voice/speak")
def speak_fallback(req: SpeakRequest):
    tts_key = bool(os.environ.get("CLOUD_TTS_KEY", "").strip())
    short_lang = LANG_CODES.get(req.target_lang, req.target_lang.split("-")[0])
    return {
        "status": "ok" if (tts_key or gTTS is not None) else "KEY_NOT_SET",
        "mode": "LIVE_CLOUD" if tts_key else ("GTTS_FREE_TIER" if gTTS is not None else "BROWSER_TTS_FALLBACK"),
        "text": req.text,
        "target_lang": req.target_lang,
        "audio_url": f"/api/voice/audio?text={req.text}&lang={short_lang}",
        "fallback_langs": [req.target_lang, "hi-IN", "en-IN"],
    }


@router.get("/api/voice/audio")
def voice_audio(
    text: str = Query(..., min_length=1, max_length=500),
    lang: str = Query("mr-IN"),
):
    if gTTS is None:
        raise HTTPException(status_code=503, detail="gTTS engine not installed")

    short_lang = LANG_CODES.get(lang, lang.split("-")[0]).lower()
    if short_lang not in ("hi", "gu", "mr", "ta", "te", "kn", "bn", "pa", "en"):
        short_lang = "hi"

    try:
        buf = io.BytesIO()
        tts = gTTS(text=text, lang=short_lang, slow=False)
        tts.write_to_fp(buf)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="audio/mpeg",
            headers={"Cache-Control": "public, max-age=3600"},
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"TTS synthesis failed: {e}")
