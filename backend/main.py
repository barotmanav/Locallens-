# LocalLens Backend — Modular FastAPI + SQLite Entrypoint
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from db import init_db
from routers import health, intelligence, alerts, preferences, translate, auth, social


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="LocalLens API",
    description="Voice-first local intelligence for Indian inter-state travellers.",
    version="1.0.0",
    lifespan=lifespan,
)

allowed_origins = [
    o.strip()
    for o in os.environ.get(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,https://locallens-gvab.onrender.com",
    ).split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"^https://.*\.vercel\.app$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(health.router)
app.include_router(intelligence.router)
app.include_router(alerts.router)
app.include_router(preferences.router)
app.include_router(translate.router)
app.include_router(auth.router)
app.include_router(social.router)
