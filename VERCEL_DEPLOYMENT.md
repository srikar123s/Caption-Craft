# Deploying Caption Craft (Vercel + Render Hybrid)

Caption Craft splits cleanly across **two free-tier services**:
- **Vercel (`dist/` + `api/index.py`):** Instant global React frontend + lightweight serverless API (Whisper, AI Analysis, BM25 Q&A, and Hybrid Fusion).
- **Render (`legacy/app.py` + `1nfine_tuned_model.pth`):** Dedicated CPU-only PyTorch server hosting your custom BiLSTM recognizer.

---

## Step 1 — Deploy the Custom BiLSTM Backend on Render

1. Push this repository to GitHub / GitLab.
2. Go to [dashboard.render.com](https://dashboard.render.com) → **New → Web Service** (or **Blueprint**, which automatically reads `render.yaml`!).
3. If creating manually:
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r legacy/requirements-render.txt`
   - **Start Command:** `uvicorn legacy.app:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/health`
   - **Instance Type:** Free
4. Deploy and copy your Render URL (e.g. `https://caption-craft-bilstm.onrender.com`).

> **Note:** Render's Free tier sleeps after ~15 minutes of inactivity. Thanks to our fallback design, **Vercel NEVER shows a wake-up screen** — if Render is asleep or times out after 20s, Vercel seamlessly falls back to Groq Whisper and keeps working!

---

## Step 2 — Deploy the Frontend + Serverless API on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import the same repository.
2. Keep the root directory as `.` (`vercel.json` configures `framework: "vite"`, `outputDirectory: "dist"`, and routes `/api/*` to `api/index.py`).
3. Add **Environment Variables**:
   - **Required:** `GROQ_API_KEY`
   - **Required for Hybrid BiLSTM + Whisper:** `CUSTOM_ASR_URL` = `https://caption-craft-bilstm.onrender.com`
   - **Optional:** `GROQ_WHISPER_MODEL` (default: `whisper-large-v3-turbo`), `GROQ_LLM_MODEL` (default: `openai/gpt-oss-120b`), `CORS_ORIGINS`
4. Click **Deploy**.

The header badge on your live Vercel site will automatically display **"Hybrid BiLSTM + Whisper"**.

---

## Limits to Know

- **4.5 MB Vercel payload limit:** The frontend automatically decodes, resamples to 16 kHz mono WAV, and chunks files up to **50 MB** into 90s windows (`~2.88 MB` each) before uploading.
- **250 MB Vercel bundle limit:** Heavy ML deps live in `legacy/requirements-render.txt` / `legacy/requirements-local.txt` and are excluded via `.vercelignore`.
