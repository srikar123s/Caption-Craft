# Caption Craft

**Caption Craft** is a production-ready **React + Vite + Tailwind CSS + FastAPI** web application for hybrid speech recognition, structured transcript intelligence, and grounded transcript Q&A — built to deploy cleanly on **Vercel's free Hobby plan**.

The original local PyTorch BiLSTM + Whisper + Streamlit implementation is preserved and upgraded under [`legacy/`](legacy/) and excluded from Vercel builds.

---

## Features

- **Upload or Record Audio** — Drag-and-drop file upload (`WAV`, `MP3`, `M4A`, `FLAC`, `OGG`, `WebM`, up to `4.5 MB` on Vercel) plus built-in browser microphone recording (`MediaRecorder`).
- **Cloud Whisper + Optional Hybrid BiLSTM Fusion** — Transcribes via Groq Whisper (`whisper-large-v3-turbo`) with language selection and timestamped segments. When `CUSTOM_ASR_URL` points to a separately hosted `legacy/app.py` BiLSTM server, both outputs are reconciled using Groq `llama-3.3-70b-versatile`.
- **Editable Transcript & Exports** — Edit inline, copy to clipboard, download `.txt`, view timestamped segments, or export `.srt` subtitles.
- **AI Transcript Intelligence** — Extracts structured summary, key points, decisions, action items (task/owner/deadline), people, organizations, dates, numbers, and a qualitative `0–100` clarity score.
- **Ask Your Transcript (Grounded RAG Q&A)** — Splits transcripts into overlapping chunks (`700` chars / `100` overlap), ranks top `4` via lightweight **pure-Python BM25** (no PyTorch/ChromaDB required on Vercel), and answers strictly from retrieved context with source chunk inspection.
- **Modern Responsive UI** — Built with React 19, Vite, Tailwind CSS v4, and Lucide React, with Light/Dark mode persistence, loading/skeleton states, error handling, and automatic stale-state clearing across uploads.

---

## Architecture

```text
Browser (React 19 + Vite + Tailwind CSS)
   │
   ├── GET  /api/health      ──► Config & hybrid mode status
   ├── POST /api/transcribe  ──► Groq Whisper (whisper-large-v3-turbo)
   │                             + optional CUSTOM_ASR_URL (legacy BiLSTM API)
   │                             + Groq Llama fusion when both return text
   ├── POST /api/analyze     ──► Groq Llama (llama-3.3-70b-versatile) JSON extraction
   └── POST /api/ask         ──► Pure-Python BM25 chunk retrieval (k=4)
                                 + Groq Llama strictly grounded answer
```

- **Vercel Frontend:** Static Vite build (`dist/`) served globally from Vercel's CDN — loads instantaneously with **no wake-up or hibernation screen**.
- **Vercel Backend:** Lightweight Python FastAPI serverless entrypoint (`api/index.py`), zero ML runtime bloat.
- **Legacy Local ML Stack:** Preserved in `legacy/` (`model_service.py`, `app.py`, `legacy_ui.py`, `requirements-local.txt`).

---

## Project Structure

```text
.
├── api/
│   └── index.py               # Vercel FastAPI serverless entrypoint (exports `app`)
├── src/
│   ├── components/
│   │   ├── Header.jsx         # Brand, API status pill, light/dark toggle
│   │   ├── AudioInputCard.jsx # Upload, mic recording, preview, language selector
│   │   ├── TranscriptCard.jsx # Editable transcript, copy, .txt/.srt, segments
│   │   ├── AnalysisCard.jsx   # KPIs, summary, decisions, action items, entities
│   │   └── AskTranscriptCard.jsx # BM25 RAG Q&A + retrieved chunk sources
│   ├── services/
│   │   └── api.js             # Typed fetch wrapper for /api/*
│   ├── utils/
│   │   └── formatters.js      # Bytes, timestamps, SRT builder, file download
│   ├── App.jsx                # Root app state & workflow orchestration
│   ├── main.jsx               # React root mount
│   └── index.css              # Tailwind CSS v4 theme setup
├── legacy/                    # Original local PyTorch BiLSTM + Whisper + Streamlit stack
│   ├── app.py                 # Upgraded BiLSTM FastAPI server (16 kHz resampling, HTTP codes)
│   ├── model_service.py       # Decoupled BiLSTM model (fixed CTC decoding + windowed inference)
│   ├── legacy_ui.py           # Upgraded legacy local UI (XSS-safe HTML escaping, clean state)
│   └── requirements-local.txt # Full local ML dependencies
├── index.html                 # Vite entry HTML
├── package.json               # React 19, Vite, Tailwind CSS v4, Lucide React
├── vite.config.js             # Vite config with /api dev proxy → :8000
├── requirements.txt           # Lightweight Vercel Python dependencies
├── vercel.json                # Vercel build & routing config
├── .vercelignore              # Excludes legacy/, venv/, model weights, *.wav
├── .env.example               # Environment variable template
└── .gitignore
```

---

## Local Development

### 1. Environment Variables

Copy `.env.example` or export your Groq API key:

```powershell
$env:GROQ_API_KEY = "your_groq_api_key_here"
```

### 2. Run Backend (`api/index.py`)

```powershell
pip install -r requirements.txt
uvicorn api.index:app --reload --host 127.0.0.1 --port 8000
```

### 3. Run React Frontend (Vite dev server)

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies all `/api/*` requests directly to `http://127.0.0.1:8000`.

### Production Build Check

```powershell
npm run build
npm run preview
```

---

## Running the Legacy Local ML Stack

The original PyTorch BiLSTM + local `faster-whisper` + Streamlit + ChromaDB stack is preserved in `legacy/`:

```powershell
pip install -r legacy/requirements-local.txt

# Streamlit UI
streamlit run legacy/legacy_ui.py

# Standalone BiLSTM FastAPI server
uvicorn legacy.app:app --reload --host 127.0.0.1 --port 8000
```

---

## Deploying to Vercel

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Keep the root directory as `.` — Vercel automatically reads `vercel.json`, `package.json`, `requirements.txt`, and `api/index.py`.
4. Add Environment Variables under **Project Settings → Environment Variables**:
   - **`GROQ_API_KEY`** *(required)* — enables transcription, analysis, and Q&A.
   - **`CUSTOM_ASR_URL`** *(optional)* — URL of a hosted `legacy/app.py` BiLSTM API (e.g. Render, Railway, or Hugging Face Spaces) to enable hybrid fusion.
   - **`GROQ_WHISPER_MODEL`** *(optional)* — defaults to `whisper-large-v3-turbo`.
   - **`GROQ_LLM_MODEL`** *(optional)* — defaults to `llama-3.3-70b-versatile`.
   - **`CORS_ORIGINS`** *(optional)* — comma-separated allowed origins (defaults to `*`).
5. Click **Deploy**.

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Returns status, `groq_configured`, `hybrid_bilstm_enabled`, model names, and `max_upload_bytes`. |
| `POST` | `/api/transcribe` | `multipart/form-data` with `audio` file and optional `language` (`en`, `auto`, `hi`, `te`, `ta`, `es`, `fr`). Returns `transcript`, `language`, `duration_sec`, `processing_time_sec`, `word_count`, `mode`, and `segments`. |
| `POST` | `/api/analyze` | JSON `{ "transcript": "..." }` → returns normalized `summary`, `key_points`, `action_items`, `people`, `organizations`, `dates`, `numbers`, `decisions`, and `quality`. |
| `POST` | `/api/ask` | JSON `{ "transcript": "...", "question": "..." }` → returns grounded `answer` and top-4 BM25 `sources`. |

---

## Free-Tier Compatibility & Known Limitations

- **Vercel Hobby Plan:** Fully compatible — static Vite frontend + lightweight Python serverless function (well under the 250 MB unzipped limit). No database or persistent server required.
- **Upload Size Limit:** Vercel Serverless Functions cap request payloads at **4.5 MB**. Compress longer audio to MP3/M4A or host `legacy/app.py` separately.
- **Local PyTorch Weights:** `1nfine_tuned_model.pth` and `whisper-tiny.en/` cannot fit inside Vercel's serverless bundle limits; they are excluded via `.vercelignore` and kept in the repo for local/external execution via `CUSTOM_ASR_URL`.
- **Groq Free Tier:** Subject to Groq's rate limits and terms of service; transcripts are sent to Groq's API for transcription, fusion, analysis, and Q&A.
- **Quality Score:** The `0–100` score from `/api/analyze` is a qualitative LLM assessment of clarity and completeness, **not** a measured Word Error Rate (WER).
