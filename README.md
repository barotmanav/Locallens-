# LocalLens 🔍
> **New city. Different language. Same confidence.**

A voice-first local intelligence and communication web app for inter-state travellers in India.

Built for **Scaler School × Wispr Flow — Build for Bharat Hackathon, Round 2**.

---

## What it does

LocalLens solves a **real problem**: when Indians travel to another state without knowing the local language, they face confusion, exclusion, and often overpaying — e.g. ₹300 quoted to a Hindi speaker vs ₹120–₹150 to a local for the same auto ride.

Three pillars:
1. 🎙 **Two-way Voice Translation** — Speak in Hindi/Gujarati, the local hears Marathi (and vice versa)
2. 🛺 **Local Fare Benchmarks** — Transparent, verified fare ranges so you know the fair price before you ride
3. 📋 **Fare Reports** — Community-submitted price observations with timestamps

---

## Quick Start (Docker — one command)

> ✅ **No API keys needed.** The app starts and shows the full UI without any secrets.
> Translation uses the free [MyMemory API](https://mymemory.translated.net) (5000 words/day, no key).

```bash
docker compose up
```

Then open → **http://localhost:5173**

The backend API is at → **http://localhost:8000** (Swagger docs: http://localhost:8000/docs)

---

## Local Development

### Frontend (React + Vite + TypeScript)

```bash
cd locallens
npm install
npm run dev
# → http://localhost:5173
```

### Backend (FastAPI + SQLite)

```bash
cd locallens/backend
pip install -r requirements.txt
uvicorn main:app --reload
# → http://localhost:8000
```

---

## Project Structure

```
locallens/
├── src/
│   ├── api/client.ts                 # Typed API client + localStorage cache of live server data
│   ├── types/locallens.ts            # Shared TypeScript interfaces
│   ├── components/
│   │   ├── AppShell.tsx              # Responsive mobile/desktop shell + customizable avatar + KEY_NOT_SET pill
│   │   ├── ComicIntro.tsx            # 4-scene Stitch comic entry (no robotic TTS)
│   │   ├── HomeHub.tsx               # City selector, fare benchmark card & quick actions
│   │   ├── LocalIntelligenceMap.tsx  # Route & fare benchmarks + nearby essentials
│   │   ├── VoiceTranslator.tsx       # Two-way Voice Bridge (Web Speech STT + MyMemory + gTTS/SpeechSynthesis)
│   │   ├── PriceAlerts.tsx           # Community-reported unusual quote feed
│   │   ├── SmartAssistant.tsx        # Grounded local Q&A assistant
│   │   ├── TrustSafety.tsx           # Alert verification (Confirm / Flag)
│   │   ├── CommunitiesPage.tsx       # Traveller/Family circles & Q&A posts
│   │   ├── ProfilePage.tsx           # JWT Auth, custom avatar, Friends/Family, Saved Routes & History
│   │   └── MyPreferences.tsx         # Language, pilot city & quick routes
│   ├── data/storyScenes.ts           # Real incident news slides
│   └── App.tsx
├── backend/
│   ├── main.py                       # Modular FastAPI entrypoint
│   ├── db.py                         # SQLite WAL-mode schema + seeded Indian city data
│   ├── cache.py                      # Redis cache with automatic in-memory TTL fallback
│   ├── auth_utils.py                 # PBKDF2-HMAC-SHA256 password hashing + JWT verification
│   ├── routers/
│   │   ├── health.py                 # /api/health (KEY_NOT_SET + cache + WAL status)
│   │   ├── intelligence.py           # Cities, cached fares, nearby essentials, quick phrases, assistant
│   │   ├── alerts.py                 # Price alerts & trust feedback
│   │   ├── preferences.py            # Per-user & default preferences
│   │   ├── translate.py              # /api/voice/translate + /api/voice/audio (gTTS) + /api/voice/speak
│   │   ├── auth.py                   # /api/v1/auth (register, login, profile + avatar_url, user search)
│   │   └── social.py                 # Saved routes, voice/assistant history, friends/family, communities
│   ├── requirements.txt
│   └── Dockerfile.backend
├── nginx.conf                        # Least-conn load balancer across backend-1 & backend-2 with failover
└── docker-compose.yml                # Redis + 2x FastAPI (shared WAL volume) + Nginx frontend
```

---

## Core Flow (End-to-End)

```
User speaks (Hindi/Gujarati)
  ↓ Browser Web Speech API (STT)
  ↓ Recognized text shown live
  ↓ POST /translate (MyMemory API → Marathi)
  ↓ Translated text shown in transcript
  ↓ Browser SpeechSynthesis (TTS) plays Marathi aloud
  ↓ Local person hears their language
  ↓ Tap "Switch Speaker" → their turn
  ↓ Full two-way conversation
```

---

## "KEY NOT SET" Transparency (Hackathon Zero-Secret Guideline)

Per hackathon guidelines, **no paid cloud API keys are hardcoded or required** to run LocalLens. When `CLOUD_STT_KEY`, `CLOUD_TRANSLATE_KEY`, or `CLOUD_TTS_KEY` are not set in `.env`, `GET /api/health` honestly reports `mode: "KEY_NOT_SET"` and the UI displays a **Safe Demo Mode** indicator while running free-tier/browser fallbacks. Configuring those environment variables in `.env` later automatically upgrades the app to full `LIVE_CLOUD` mode without code changes.

| Feature | Status without keys (`KEY_NOT_SET`) | Upgrade with `.env` Cloud Keys |
|---|---|---|
| Speech Recognition | Browser Web Speech API (Chrome/Edge) | `CLOUD_STT_KEY` |
| Translation | MyMemory free tier + Redis/TTL cache | `CLOUD_TRANSLATE_KEY` |
| Text-to-Speech | Backend `gTTS` MP3 stream + Browser `SpeechSynthesis` | `CLOUD_TTS_KEY` |
| Local Intelligence & Social | Seeded SQLite (WAL mode) + Redis cache | Same persistent SQLite/DB |

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/health` | App health check |
| POST | `/translate` | Translate text between Indian languages |
| GET | `/fares` | List fare reports (filterable by city/route) |
| POST | `/report-fare` | Submit a new fare observation |

Swagger UI: `http://localhost:8000/docs`

---

## Languages Supported

Hindi • Gujarati • Marathi • Tamil • Telugu • Kannada • Bengali • English (Indian)

---

## Characters

| Character | Who | Skin Tone |
|---|---|---|
| Aarav | Young traveller from Gujarat | #E5AC84 |
| Diya | Child travelling with Aarav | #F0C2A2 |
| Ramesh | Skeptical local at auto stand | #CFA088 |
| Shankar Dada | Friendly auto driver | #A4643E |
| Aaji | Local grandmother/elder | #D4A480 |

All characters are SVG-based with exact pixel-sampled Indian skin tones and outfit colors from recorded reference footage.

---

## Architecture Trade-offs & Production Path

- **Database (SQLite WAL → PostgreSQL):** For zero-secret hackathon portability, `backend-1` and `backend-2` share a SQLite volume in WAL mode (`PRAGMA journal_mode=WAL;`, `busy_timeout=15000`). For high-concurrency production writes across multiple containers, swap the connection layer to PostgreSQL (`DATABASE_URL`).
- **Distributed Cache (Redis + Local Fallback):** In Docker (`docker-compose.yml`), `backend-1` and `backend-2` depend on `redis:7-alpine` as a shared distributed cache. The in-memory TTL store (`memory-ttl-single-instance`) is only a single-process local dev fallback when Redis is offline.
- **External Translation Privacy:** Without `CLOUD_TRANSLATE_KEY`, demo translations use the public MyMemory free-tier API, and the UI warns travellers not to enter sensitive personal details. Configuring `CLOUD_TRANSLATE_KEY` routes requests through a private cloud endpoint.
- **Security Controls:** `JWT_SECRET` is read from the environment (or generated randomly per runtime volume if unset—never hardcoded), CORS restricts origins/methods/headers without wildcard credentials, SQL queries are parameterized, and `post_upvotes` enforces one upvote per user per post.

---

## Hackathon Submission

- **GitHub**: Public repository ✅
- **docker-compose.yml**: One-command startup ✅
- **No secrets required**: App starts and renders without API keys ✅
- **Original code**: All components written from scratch ✅

---

## News Context (Problem Evidence)

- [Times of India, Dec 2024](https://timesofindia.indiatimes.com/etimes/trending/hindi-vs-kannada-bengaluru-auto-drivers-charge-differently-based-on-language/articleshow/115899303.cms) — Hindi vs Kannada: Bengaluru auto drivers charge differently based on language
- [Indian Express, Jun 2025](https://indianexpress.com/article/trending/trending-in-india/bengaluru-auto-driver-threaten-woman-over-extra-fare-kannada-viral-video-10064750/) — Bengaluru auto driver threatens woman over extra fare

---

*LocalLens — Built with ❤️ for every Indian traveller, student, and family.*
