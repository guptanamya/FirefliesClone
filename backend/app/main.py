"""FastAPI application entry point."""
from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select

from . import models
from .database import Base, SessionLocal, engine
from .routers import action_items, meetings, meta, search


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # Seed on first boot so a fresh deploy (e.g. Render free tier, which has an
    # ephemeral disk) is immediately usable. Disable with AUTO_SEED=false.
    if os.getenv("AUTO_SEED", "true").lower() == "true":
        with SessionLocal() as db:
            if not db.scalar(select(func.count(models.Meeting.id))):
                from .seed import seed_database

                seed_database(db)
    yield


app = FastAPI(
    title="Fireflies Clone API",
    version="1.0.0",
    description="Meetings, transcripts, AI notes and action items.",
    lifespan=lifespan,
)

origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX") or None,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

app.include_router(meetings.router)
app.include_router(action_items.router)
app.include_router(search.router)
app.include_router(meta.router)


@app.get("/api/health", tags=["meta"])
def health() -> dict[str, str]:
    return {"status": "ok"}
