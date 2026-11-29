# LocalLens Backend — Modular FastAPI + SQLite Entrypoint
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

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(intelligence.router)
app.include_router(alerts.router)
app.include_router(preferences.router)
app.include_router(translate.router)
app.include_router(auth.router)
app.include_router(social.router)
