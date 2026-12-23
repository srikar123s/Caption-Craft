# Deploying Caption Craft on Vercel

Caption Craft is now a **React + Vite + Tailwind CSS + FastAPI** application ready for **Vercel's free Hobby plan**. The original local PyTorch BiLSTM + Whisper + Streamlit stack is archived in `legacy/` and excluded from Vercel builds via `.vercelignore`.

## Quick Deploy Steps

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the repo at [vercel.com/new](https://vercel.com/new).
3. Keep the root directory as `.` (`vercel.json` configures `framework: "vite"`, `outputDirectory: "dist"`, and routes `/api/*` to `api/index.py`).
4. Add **Environment Variables**:
   - **Required:** `GROQ_API_KEY`
   - **Optional:** `CUSTOM_ASR_URL` (URL of a separately hosted `legacy/app.py` BiLSTM server to enable hybrid fusion)
   - **Optional:** `GROQ_WHISPER_MODEL` (default: `whisper-large-v3-turbo`), `GROQ_LLM_MODEL` (default: `llama-3.3-70b-versatile`), `CORS_ORIGINS`
5. Click **Deploy**.

## Vercel Limits to Know

- **4.5 MB upload limit:** Enforced on both client and server (`HTTP 413`).
- **250 MB serverless bundle limit:** Root `requirements.txt` includes only `fastapi`, `groq`, `httpx`, and `python-multipart`. Heavy ML packages live in `legacy/requirements-local.txt`.
- **Root `app.py` conflict eliminated:** Moving `app.py` into `legacy/app.py` prevents Vercel from mis-detecting the PyTorch server instead of `api/index.py`.
