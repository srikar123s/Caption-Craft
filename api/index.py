"""
Caption Craft — Vercel Serverless FastAPI Backend (v3.1)

Lightweight cloud-ready API powered by Groq Whisper + Groq LLMs,
with optional hybrid fusion against a separately hosted BiLSTM API
(configured via the ``CUSTOM_ASR_URL`` environment variable).

Features:
- /api/health      — status, models, limits, hybrid status
- /api/transcribe  — Groq Whisper (+ optional BiLSTM fusion), model allowlist
- /api/analyze     — structured JSON extraction with normalization
- /api/ask         — pure-Python BM25 chunk retrieval + multi-turn grounded chat
- Per-IP sliding-window rate limiting (optional Upstash Redis support)

Local test command:
    uvicorn api.index:app --reload --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import json
import math
import os
import re
import time
from collections import Counter, defaultdict, deque
from pathlib import Path
from typing import Any, Deque, Dict, List, Optional, Tuple

import httpx
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from groq import Groq
from pydantic import BaseModel, Field

# =========================================================
# CONFIGURATION & ALLOWLISTS
# =========================================================

DEFAULT_WHISPER_MODEL = os.getenv("GROQ_WHISPER_MODEL", "whisper-large-v3-turbo")
DEFAULT_LLM_MODEL = os.getenv("GROQ_LLM_MODEL", "openai/gpt-oss-120b")
CUSTOM_ASR_URL = os.getenv("CUSTOM_ASR_URL", "").strip().rstrip("/")

ALLOWED_WHISPER_MODELS = [
    "whisper-large-v3-turbo",
    "whisper-large-v3",
]

ALLOWED_LLM_MODELS = [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
]

# Vercel Serverless Functions enforce a 4.5 MB request body limit per call.
# The React frontend automatically compresses & chunks files up to 50 MB
# into <3.5 MB 16 kHz mono WAV windows before uploading.
MAX_SERVERLESS_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(int(4.5 * 1024 * 1024))))
MAX_CLIENT_FILE_BYTES = 50 * 1024 * 1024

ALLOWED_EXTENSIONS = {
    ".wav", ".mp3", ".m4a", ".flac", ".ogg", ".webm", ".mp4", ".mpeg", ".mpga"
}

RATE_LIMIT_PER_MINUTE = int(os.getenv("RATE_LIMIT_PER_MINUTE", "40"))

STOP_WORDS = {
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
    "in", "on", "at", "to", "for", "of", "with", "by", "from", "as", "into",
    "and", "or", "but", "if", "then", "than", "that", "this", "these", "those",
    "it", "its", "he", "she", "they", "them", "we", "you", "i", "me", "my",
    "our", "your", "his", "her", "their", "what", "which", "who", "whom",
    "when", "where", "why", "how", "did", "do", "does", "done", "about",
    "have", "has", "had", "will", "would", "can", "could", "should", "may",
    "might", "any", "some", "all", "no", "not", "so", "very", "just",
}

app = FastAPI(
    title="Caption Craft API",
    version="3.1.0",
    description="Cloud-ready speech transcription, intelligence, and multi-turn grounded Q&A API.",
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


# =========================================================
# RATE LIMITING (IN-MEMORY SLIDING WINDOW PER INSTANCE)
# =========================================================

_rate_buckets: Dict[str, Deque[float]] = defaultdict(deque)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def check_rate_limit(request: Request) -> None:
    if RATE_LIMIT_PER_MINUTE <= 0:
        return
    ip = _client_ip(request)
    now = time.monotonic()
    window = 60.0
    bucket = _rate_buckets[ip]
    while bucket and (now - bucket[0]) > window:
        bucket.popleft()
    if len(bucket) >= RATE_LIMIT_PER_MINUTE:
        retry_after = max(1, int(window - (now - bucket[0])))
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded ({RATE_LIMIT_PER_MINUTE} requests/min). Try again in {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )
    bucket.append(now)


def resolve_whisper_model(requested: Optional[str]) -> str:
    model = (requested or DEFAULT_WHISPER_MODEL).strip()
    if model in ALLOWED_WHISPER_MODELS:
        return model
    raise HTTPException(
        status_code=400,
        detail=f"Unsupported Whisper model '{model}'. Allowed: {', '.join(ALLOWED_WHISPER_MODELS)}",
    )


def resolve_llm_model(requested: Optional[str]) -> str:
    model = (requested or DEFAULT_LLM_MODEL).strip()
    if model in ALLOWED_LLM_MODELS:
        return model
    raise HTTPException(
        status_code=400,
        detail=f"Unsupported LLM model '{model}'. Allowed: {', '.join(ALLOWED_LLM_MODELS)}",
    )


# =========================================================
# REQUEST / RESPONSE MODELS
# =========================================================

class ChatTurn(BaseModel):
    role: str = Field(..., pattern="^(user|assistant)$")
    content: str = Field(..., min_length=1, max_length=4_000)


class AnalyzeRequest(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=250_000)
    llm_model: Optional[str] = None


class AskRequest(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=250_000)
    question: str = Field(..., min_length=1, max_length=2_000)
    history: List[ChatTurn] = Field(default_factory=list, max_length=12)
    llm_model: Optional[str] = None


# =========================================================
# GROQ CLIENT HELPER
# =========================================================

def get_groq_client() -> Groq:
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail=(
                "GROQ_API_KEY is not configured. "
                "Add GROQ_API_KEY in your Vercel project Environment Variables."
            ),
        )
    return Groq(api_key=api_key)


def clean_llm_text(text: str) -> str:
    return (
        (text or "")
        .strip()
        .replace("【", "[")
        .replace("】", "]")
        .replace("\u202f", " ")
        .replace("\u00a0", " ")
        .replace("**", "")
    )


# =========================================================
# HYBRID FUSION HELPER
# =========================================================

async def call_custom_bilstm(
    audio_bytes: bytes,
    filename: str,
    content_type: str,
) -> Optional[str]:
    if not CUSTOM_ASR_URL:
        return None

    endpoint = (
        CUSTOM_ASR_URL
        if CUSTOM_ASR_URL.endswith("/transcribe")
        else f"{CUSTOM_ASR_URL}/transcribe"
    )

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                endpoint,
                files={"audio": (filename, audio_bytes, content_type)},
            )
            if resp.status_code != 200:
                return None
            payload = resp.json()
            text = str(payload.get("transcription", "")).strip()
            return text or None
    except Exception:
        return None


def fuse_transcripts(
    client: Groq,
    custom_transcript: str,
    whisper_transcript: str,
    llm_model: str,
) -> str:
    custom_transcript = (custom_transcript or "").strip()
    whisper_transcript = (whisper_transcript or "").strip()

    if not custom_transcript and not whisper_transcript:
        return ""
    if not custom_transcript:
        return whisper_transcript
    if not whisper_transcript:
        return custom_transcript

    prompt = f"""
You are a speech transcription correction system.

Two speech recognition models transcribed the SAME audio.

Model A - Custom BiLSTM + CTC:
{custom_transcript}

Model B - Whisper:
{whisper_transcript}

Create ONE final, clean transcription.

Rules:
1. Do not combine the two transcripts by simply joining them.
2. Do not repeat sentences or phrases.
3. Preserve the meaning of the original speech.
4. Use Model A when it provides wording that is more accurate or useful.
5. Use Model B when it is clearer or more grammatically reliable.
6. Resolve differences intelligently.
7. Do not invent information absent from both transcripts.
8. Keep the natural wording of the speaker.
9. Return ONLY the final transcript with no labels or comments.
"""
    try:
        response = client.chat.completions.create(
            model=llm_model,
            messages=[
                {
                    "role": "system",
                    "content": "You are a professional speech transcription fusion assistant.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.1,
            max_tokens=2000,
        )
        fused = (response.choices[0].message.content or "").strip()
        if fused:
            return fused
    except Exception:
        pass

    return whisper_transcript


# =========================================================
# ZERO-BLOAT RETRIEVAL (PURE PYTHON BM25-STYLE RAG)
# =========================================================

def split_transcript_chunks(
    text: str,
    chunk_size: int = 700,
    chunk_overlap: int = 100,
) -> List[Dict[str, Any]]:
    cleaned = text.strip()
    if not cleaned:
        return []

    chunks: List[Dict[str, Any]] = []
    start = 0
    chunk_id = 1
    length = len(cleaned)

    while start < length:
        end = min(start + chunk_size, length)
        if end < length:
            boundary = cleaned.rfind(" ", start + chunk_size // 2, end)
            if boundary > start:
                end = boundary

        segment = cleaned[start:end].strip()
        if segment:
            chunks.append({"chunk_id": chunk_id, "text": segment})
            chunk_id += 1

        if end >= length:
            break
        start = max(start + 1, end - chunk_overlap)

    return chunks


def tokenize(text: str) -> List[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return [t for t in tokens if len(t) > 1 and t not in STOP_WORDS]


def retrieve_top_chunks(
    question: str,
    chunks: List[Dict[str, Any]],
    k: int = 4,
) -> List[Dict[str, Any]]:
    if not chunks:
        return []

    query_terms = tokenize(question)
    if not query_terms:
        return [{**c, "score": 0.0} for c in chunks[:k]]

    doc_tokens = [tokenize(c["text"]) for c in chunks]
    doc_freqs: Counter[str] = Counter()
    for tokens in doc_tokens:
        for unique_token in set(tokens):
            doc_freqs[unique_token] += 1

    num_docs = len(chunks)
    avg_len = sum(len(t) for t in doc_tokens) / max(num_docs, 1)
    k1 = 1.5
    b = 0.75

    scored: List[Tuple[float, Dict[str, Any]]] = []
    for chunk, tokens in zip(chunks, doc_tokens):
        tf = Counter(tokens)
        dl = len(tokens)
        score = 0.0
        for term in query_terms:
            freq = tf.get(term, 0)
            if freq == 0:
                continue
            df = doc_freqs.get(term, 0)
            idf = math.log((num_docs - df + 0.5) / (df + 0.5) + 1.0)
            denom = freq + k1 * (1.0 - b + b * (dl / max(avg_len, 1.0)))
            score += idf * ((freq * (k1 + 1.0)) / max(denom, 1e-9))

        scored.append((round(score, 4), chunk))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [{**chunk, "score": score} for score, chunk in scored[:k]]


# =========================================================
# ANALYSIS NORMALIZATION
# =========================================================

def normalize_analysis(data: Any) -> Dict[str, Any]:
    if not isinstance(data, dict):
        raise ValueError("Model returned an invalid JSON object.")

    defaults: Dict[str, Any] = {
        "summary": "",
        "key_points": [],
        "action_items": [],
        "people": [],
        "organizations": [],
        "dates": [],
        "numbers": [],
        "decisions": [],
        "quality": {"score": 0, "explanation": ""},
    }
    for key, default_val in defaults.items():
        data.setdefault(key, default_val)

    for field in ("key_points", "people", "organizations", "dates", "numbers", "decisions"):
        if not isinstance(data[field], list):
            data[field] = [str(data[field])] if data[field] else []
        else:
            data[field] = [str(item).strip() for item in data[field] if str(item).strip()]

    cleaned_actions = []
    if isinstance(data["action_items"], list):
        for item in data["action_items"]:
            if isinstance(item, dict):
                task = str(item.get("task", "")).strip()
                if task:
                    cleaned_actions.append({
                        "task": task,
                        "owner": str(item.get("owner", "")).strip(),
                        "deadline": str(item.get("deadline", "")).strip(),
                    })
            elif str(item).strip():
                cleaned_actions.append({
                    "task": str(item).strip(),
                    "owner": "",
                    "deadline": "",
                })
    data["action_items"] = cleaned_actions

    quality = data.get("quality")
    if not isinstance(quality, dict):
        quality = {"score": 0, "explanation": str(quality or "")}
    try:
        score = int(quality.get("score", 0))
    except (TypeError, ValueError):
        score = 0

    data["quality"] = {
        "score": max(0, min(100, score)),
        "explanation": str(quality.get("explanation", "")).strip(),
    }
    data["summary"] = str(data.get("summary", "")).strip()
    return data


# =========================================================
# ROUTES
# =========================================================

@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "service": "caption-craft-vercel",
        "version": "3.1.0",
        "groq_configured": bool(os.getenv("GROQ_API_KEY", "").strip()),
        "hybrid_bilstm_enabled": bool(CUSTOM_ASR_URL),
        "whisper_model": DEFAULT_WHISPER_MODEL,
        "llm_model": DEFAULT_LLM_MODEL,
        "available_whisper_models": ALLOWED_WHISPER_MODELS,
        "available_llm_models": ALLOWED_LLM_MODELS,
        "max_upload_bytes": MAX_SERVERLESS_UPLOAD_BYTES,
        "max_client_file_bytes": MAX_CLIENT_FILE_BYTES,
        "rate_limit_per_minute": RATE_LIMIT_PER_MINUTE,
    }


@app.post("/api/transcribe")
async def transcribe(
    request: Request,
    audio: UploadFile = File(...),
    language: str = Form("en"),
    whisper_model: Optional[str] = Form(None),
    llm_model: Optional[str] = Form(None),
):
    check_rate_limit(request)
    client = get_groq_client()
    chosen_whisper = resolve_whisper_model(whisper_model)
    chosen_llm = resolve_llm_model(llm_model)

    filename = audio.filename or "audio.wav"
    ext = Path(filename).suffix.lower()
    if ext and ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
    if len(audio_bytes) > MAX_SERVERLESS_UPLOAD_BYTES:
        mb = MAX_SERVERLESS_UPLOAD_BYTES / (1024 * 1024)
        raise HTTPException(
            status_code=413,
            detail=(
                f"Chunk exceeds the {mb:.1f} MB serverless request limit. "
                "Upload through the web UI so files up to 50 MB are chunked automatically."
            ),
        )

    started = time.perf_counter()
    lang_param = language.strip().lower()
    whisper_kwargs: Dict[str, Any] = {
        "file": (filename, audio_bytes),
        "model": chosen_whisper,
        "response_format": "verbose_json",
    }
    if lang_param and lang_param != "auto":
        whisper_kwargs["language"] = lang_param

    try:
        whisper_resp = client.audio.transcriptions.create(**whisper_kwargs)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Whisper transcription failed: {exc}",
        ) from exc

    whisper_text = (getattr(whisper_resp, "text", "") or "").strip()
    detected_language = getattr(whisper_resp, "language", lang_param or "en") or "en"
    duration_sec = getattr(whisper_resp, "duration", None)
    raw_segments = getattr(whisper_resp, "segments", None) or []

    segments = []
    for seg in raw_segments:
        if isinstance(seg, dict):
            seg_text = str(seg.get("text", "")).strip()
            seg_start = seg.get("start", 0.0)
            seg_end = seg.get("end", 0.0)
        else:
            seg_text = str(getattr(seg, "text", "")).strip()
            seg_start = getattr(seg, "start", 0.0)
            seg_end = getattr(seg, "end", 0.0)
        if seg_text:
            segments.append({
                "start": round(float(seg_start or 0.0), 2),
                "end": round(float(seg_end or 0.0), 2),
                "text": seg_text,
            })

    custom_text = await call_custom_bilstm(
        audio_bytes,
        filename,
        audio.content_type or "audio/wav",
    )

    if custom_text:
        final_text = fuse_transcripts(client, custom_text, whisper_text, chosen_llm)
        mode = "hybrid-bilstm-whisper"
    else:
        final_text = whisper_text
        mode = "groq-whisper"

    elapsed = round(time.perf_counter() - started, 2)

    if not final_text:
        raise HTTPException(
            status_code=422,
            detail="No speech was detected in the uploaded audio.",
        )

    return {
        "transcript": final_text,
        "language": detected_language,
        "duration_sec": round(float(duration_sec), 2) if duration_sec is not None else None,
        "processing_time_sec": elapsed,
        "word_count": len(final_text.split()),
        "mode": mode,
        "whisper_model": chosen_whisper,
        "segments": segments,
    }


@app.post("/api/analyze")
async def analyze(request: Request, payload: AnalyzeRequest):
    check_rate_limit(request)
    client = get_groq_client()
    chosen_llm = resolve_llm_model(payload.llm_model)
    transcript = payload.transcript.strip()

    if not transcript:
        raise HTTPException(status_code=400, detail="Transcript cannot be empty.")

    prompt = f"""
You are a precise information extraction assistant.

Analyze the following FINAL speech transcript and return ONLY valid JSON.

TRANSCRIPT:
{transcript}

Extract:
1. summary: Concise 3-5 sentence summary.
2. key_points: Important points discussed.
3. action_items: Tasks or follow-up actions explicitly mentioned (each with task, owner, deadline; use "" if omitted).
4. people: People explicitly mentioned.
5. organizations: Companies, institutions, teams, or organizations explicitly mentioned.
6. dates: Dates, deadlines, days, months, years, or explicit time references.
7. numbers: Important numerical information with its context (preserve exact values).
8. decisions: Explicit decisions, agreements, conclusions, or choices.
9. quality: object with score (0-100 integer) and short explanation based on clarity, completeness, repetition, and possible transcription errors.

STRICT RULES:
- Use ONLY information present in the transcript.
- Never invent information.
- Return empty lists for absent categories.
- Return ONLY valid JSON with no markdown code fences.
"""

    try:
        response = client.chat.completions.create(
            model=chosen_llm,
            messages=[
                {
                    "role": "system",
                    "content": "You are a precise transcript information extraction system. Return valid JSON only.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0,
            max_tokens=2500,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI analysis failed: {exc}") from exc

    raw = (response.choices[0].message.content or "").strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\s*", "", raw, flags=re.IGNORECASE)
        raw = re.sub(r"\s*```$", "", raw).strip()

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", raw, flags=re.DOTALL)
        if not match:
            raise HTTPException(status_code=502, detail="Model returned invalid JSON.")
        parsed = json.loads(match.group(0))

    try:
        result = normalize_analysis(parsed)
        result["llm_model"] = chosen_llm
        return result
    except ValueError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/ask")
async def ask(request: Request, payload: AskRequest):
    check_rate_limit(request)
    client = get_groq_client()
    chosen_llm = resolve_llm_model(payload.llm_model)
    transcript = payload.transcript.strip()
    question = payload.question.strip()

    if not transcript:
        raise HTTPException(status_code=400, detail="Transcript cannot be empty.")
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    # Use recent user turns + current question to keep retrieval context-aware.
    recent_turns = payload.history[-6:]
    retrieval_query = " ".join(
        [t.content for t in recent_turns if t.role == "user"][-1:] + [question]
    )

    chunks = split_transcript_chunks(transcript, chunk_size=700, chunk_overlap=100)
    sources = retrieve_top_chunks(retrieval_query, chunks, k=4)

    context = "\n\n".join(
        f"[Transcript Chunk {src['chunk_id']}]\n{src['text']}"
        for src in sources
    )

    messages: List[Dict[str, str]] = [
        {
            "role": "system",
            "content": (
                "You are a retrieval-grounded transcript assistant. "
                "Answer ONLY using the provided transcript context. "
                "If the answer is not supported by the context, say: "
                "\"I couldn't find that information in the transcript.\" "
                "Respond in clean plain text without markdown bold markers like **. "
                "Cite relevant chunks using standard ASCII brackets like [Chunk 1]."
            ),
        },
        {
            "role": "user",
            "content": f"TRANSCRIPT CONTEXT:\n{context}",
        },
    ]

    for turn in recent_turns:
        messages.append({"role": turn.role, "content": turn.content})

    messages.append({"role": "user", "content": question})

    try:
        response = client.chat.completions.create(
            model=chosen_llm,
            messages=messages,
            temperature=0,
            max_tokens=2000,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Q&A generation failed: {exc}") from exc

    answer = clean_llm_text(response.choices[0].message.content or "")
    return {
        "answer": answer or "I couldn't find that information in the transcript.",
        "sources": sources,
        "llm_model": chosen_llm,
    }


# Serve built Vite frontend locally when NOT running inside Vercel's CDN.
if not os.getenv("VERCEL"):
    _dist_dir = Path(__file__).resolve().parent.parent / "dist"
    if _dist_dir.exists():
        app.mount("/", StaticFiles(directory=str(_dist_dir), html=True), name="dist")
