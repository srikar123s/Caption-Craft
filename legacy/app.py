"""
Standalone FastAPI service for Caption Craft's custom BiLSTM speech recognizer.

Usage:
    uvicorn app:app --reload --host 127.0.0.1 --port 8000

Note: For Vercel serverless deployment, use ``api/index.py`` instead.
This service can optionally be hosted on Render / Railway / Hugging Face Spaces
and connected to the Vercel app via the ``CUSTOM_ASR_URL`` environment variable.
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

try:
    from legacy.model_service import get_model_info, load_model, predict_audio_bytes
except ModuleNotFoundError:
    from model_service import get_model_info, load_model, predict_audio_bytes

MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(25 * 1024 * 1024)))


@asynccontextmanager
async def lifespan(_: FastAPI):
    load_model()
    yield


app = FastAPI(
    title="Caption Craft BiLSTM Speech Recognition API",
    version="2.1.0",
    lifespan=lifespan,
)

raw_origins = os.getenv("CORS_ORIGINS", "*").strip()
allow_origins = [o.strip() for o in raw_origins.split(",") if o.strip()] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials="*" not in allow_origins,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


class TranscriptionResponse(BaseModel):
    transcription: str
    sample_rate: int


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "caption-craft-bilstm",
        **get_model_info(),
    }


@app.post("/transcribe", response_model=TranscriptionResponse)
async def transcribe(audio: UploadFile = File(...)):
    if not audio:
        raise HTTPException(status_code=400, detail="No audio file uploaded.")

    try:
        audio_bytes = await audio.read()
        if not audio_bytes:
            raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
        if len(audio_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds maximum size of {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
            )

        text, sample_rate = predict_audio_bytes(audio_bytes)
        return TranscriptionResponse(transcription=text, sample_rate=sample_rate)

    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Transcription failed: {exc}",
        ) from exc
