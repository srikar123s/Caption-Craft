# Caption Craft

Caption Craft is a hybrid speech-recognition and transcript-intelligence application for English audio, with a focus on speech that may be difficult for general-purpose recognizers to transcribe. It combines a locally stored custom BiLSTM model with Whisper, optionally reconciles their outputs with Groq, and exposes the result through an interactive Streamlit interface or a FastAPI endpoint.

**Project categories:** Python · Streamlit · FastAPI · PyTorch · AI/ML · NLP · Retrieval-Augmented Generation

> **Important:** This repository contains a Python/Streamlit application. It does not currently contain a React frontend. The “React” item often shown in project templates is therefore not applicable to this implementation.

## Quick Start

The shortest path to run the user interface is:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
streamlit run streamlit_app.py
```

Then open `http://localhost:8501`, upload one of the sample WAV files, and select **Transcribe Audio**. Local transcription does not require a Groq key. Add the key described in [Environment Configuration](#10-environment-configuration) to enable fusion, structured analysis, and transcript questions.

## Table of Contents

- [1. Overview](#1-overview)
- [2. Problem Statement](#2-problem-statement)
- [3. Objectives](#3-objectives)
- [4. Key Features](#4-key-features)
- [5. Screenshots & Demo](#5-screenshots--demo)
- [6. System Architecture](#6-system-architecture)
- [7. Technology Stack](#7-technology-stack)
- [8. Project Structure](#8-project-structure)
- [9. Installation & Setup](#9-installation--setup)
- [10. Environment Configuration](#10-environment-configuration)
- [11. Running the Application](#11-running-the-application)
- [12. API Documentation](#12-api-documentation)
- [13. Dataset & Data Sources](#13-dataset--data-sources)
- [14. Methodology & Implementation](#14-methodology--implementation)
- [15. Results & Evaluation](#15-results--evaluation)
- [16. Limitations](#16-limitations)
- [17. Future Scope](#17-future-scope)
- [18. Contributing](#18-contributing)
- [19. License](#19-license)
- [20. Authors & Acknowledgements](#20-authors--acknowledgements)

## 1. Overview

Caption Craft accepts an audio file and produces a cleaned final transcript. The Streamlit application then provides:

- Audio preview and support for WAV, FLAC, MP3, M4A, and OGG uploads.
- A custom BiLSTM/CTC transcription pass using `1nfine_tuned_model.pth`.
- A local `faster-whisper` transcription pass using the bundled `whisper-tiny.en` model.
- Hybrid transcript fusion through Groq when `GROQ_API_KEY` is configured.
- Structured extraction of summaries, key points, action items, people, organizations, dates, numbers, decisions, and a quality score.
- Retrieval-Augmented Generation (RAG) questions grounded in the final transcript.
- Download of the final transcript as a text file.

The repository also includes `app.py`, a standalone FastAPI service for the custom BiLSTM model.

### User journey

1. **Select audio:** The user chooses an audio file through Streamlit’s uploader. The interface previews the file before processing.
2. **Prepare audio:** The upload is decoded, converted to mono, converted to `float32`, and resampled to 16 kHz.
3. **Recognize speech:** The same prepared audio is sent to the custom model and to local Whisper.
4. **Reconcile text:** The application chooses a usable result. When Groq is available, it receives both candidate transcripts and is asked to produce one non-repetitive transcript.
5. **Review and export:** The final text, processing time, detected language, and word count are displayed. The user can download a `.txt` file.
6. **Understand the transcript:** The user can request structured extraction or ask a question grounded in retrieved transcript chunks.

### Operating modes

| Mode | Entry point | Local models | Groq required | Main output |
|---|---|---:|---:|---|
| Streamlit transcription | `streamlit_app.py` | BiLSTM + Whisper | No | Hybrid/fallback transcript |
| Streamlit analysis | `streamlit_app.py` | Existing transcript | Yes | Structured JSON rendered as cards |
| Streamlit transcript Q&A | `streamlit_app.py` | Embedding model | Yes | Grounded answer and source chunks |
| FastAPI transcription | `app.py` | BiLSTM | No | JSON transcription response |

### What is not included

This repository does not include model training code, a database, user authentication, a React client, a mobile client, a background job queue, or a production deployment manifest. The bundled weights are used for inference only.

## 2. Problem Statement

Speech-to-text quality can vary with accents, recording conditions, vocabulary, and model bias. A single recognizer may produce incomplete, repeated, or grammatically inconsistent text. After transcription, users may still need to manually identify decisions, action items, dates, and other important information.

Caption Craft addresses this workflow by combining two transcription approaches and adding transcript-specific analysis and question answering. The application is intended as an assistive tool; it should not be treated as a certified or fully automated record of speech.

## 3. Objectives

1. Convert uploaded English speech into a usable transcript.
2. Compare complementary local recognition approaches.
3. Produce one readable transcript instead of exposing competing model outputs.
4. Extract structured information from the transcript.
5. Answer questions using retrieved transcript context rather than unrelated outside knowledge.
6. Provide a simple local UI and a programmatic HTTP endpoint.
7. Support CPU execution while using CUDA when it is available.

## 4. Key Features

### Hybrid transcription

The Streamlit workflow:

1. Reads the uploaded audio with `soundfile`.
2. Converts stereo audio to mono.
3. Resamples audio to 16 kHz.
4. Runs the custom BiLSTM model.
5. Runs local Whisper with English language settings, beam search, and voice-activity filtering.
6. Uses Groq to reconcile both transcripts when configured.
7. Falls back to the Whisper transcript if Groq is unavailable or fusion fails.

The two model outputs are intentionally not shown as separate user-facing transcripts. The interface stores and displays the final result in Streamlit session state under `final_transcript`. Starting a new transcription clears the previous structured analysis so that analysis cannot accidentally be associated with an older audio file.

### Transcript intelligence

Groq is prompted to return structured JSON containing:

- A concise summary.
- Key points.
- Action items with task, owner, and deadline fields.
- People and organizations.
- Dates and time references.
- Important numbers and their context.
- Explicit decisions.
- A quality score from 0 to 100 and an explanation.

The response is parsed as JSON. Accidental Markdown code fences are removed, missing fields receive defaults, list fields are normalized, action items are converted to objects with `task`, `owner`, and `deadline`, and the quality score is clamped to the range 0–100. This normalization protects the UI from common formatting variations in LLM responses, but it does not prove that the extracted content is factually correct.

### Transcript questions

The final transcript is split into overlapping chunks, embedded with `sentence-transformers/all-MiniLM-L6-v2`, indexed in an in-memory Chroma collection, and queried with similarity search. The retrieved chunks are supplied to Groq so answers remain grounded in the transcript. Retrieved source chunks are displayed in the UI.

### FastAPI service

`app.py` provides `POST /transcribe` for clients that need the custom model directly, without the Streamlit analysis workflow.

### Supported upload formats

The Streamlit uploader advertises `wav`, `flac`, `mp3`, `m4a`, and `ogg`. Actual decoding support depends on the installed SoundFile/Audio backend and the file’s encoding. If a format cannot be decoded, the UI displays the exception raised during processing.

## 5. Screenshots & Demo

The application is launched locally at `http://localhost:8501`. A typical demo flow is:

1. Upload an audio file.
2. Select **Transcribe Audio**.
3. Review the final transcript and processing metadata.
4. Select **Analyze Transcript**.
5. Ask a question under **Ask Your Transcript**.
6. Download the transcript.

Screenshots can be added to this section after capturing the running application:

```text
docs/screenshots/upload.png
docs/screenshots/transcript.png
docs/screenshots/analysis.png
docs/screenshots/rag-question.png
```

No screenshot files are currently included in the repository.

## 6. System Architecture

```text
                           +----------------------+
                           |  User uploads audio  |
                           +----------+-----------+
                                      |
                                      v
                           +----------------------+
                           | Streamlit UI         |
                           | streamlit_app.py     |
                           +----------+-----------+
                                      |
                    +-----------------+-----------------+
                    |                                   |
                    v                                   v
        +-------------------------+          +-------------------------+
        | Custom BiLSTM / CTC     |          | Local faster-whisper    |
        | app.py + .pth artifact  |          | whisper-tiny.en         |
        +------------+------------+          +------------+------------+
                     \                           /
                      \                         /
                       v                       v
                         +--------------------+
                         | Transcript fusion |
                         | Groq, optional     |
                         +---------+----------+
                                   |
                    +--------------+---------------+
                    |                              |
                    v                              v
          +---------------------+        +----------------------+
          | Structured analysis  |        | RAG transcript Q&A   |
          | Groq JSON extraction |        | Chroma + embeddings  |
          +---------------------+        +----------+-----------+
                                                     |
                                                     v
                                           +----------------------+
                                           | Grounded Groq answer |
                                           +----------------------+

             Separate programmatic path:
             Client -> FastAPI /transcribe -> Custom BiLSTM -> JSON
```

The application does not use a database. Chroma indexes are created in memory for the current transcript and are cached by Streamlit during the session.

### Request and data flow

The Streamlit workflow is synchronous from the user’s perspective. A transcription button click runs all recognition stages in the Streamlit process:

```text
UploadedFile
    -> bytes
    -> SoundFile decode
    -> mono float32 waveform
    -> 16 kHz resampling
    -> custom BiLSTM prediction
    -> Whisper prediction
    -> optional Groq fusion
    -> st.session_state["final_transcript"]
```

Analysis and Q&A are separate actions and operate on the stored final transcript. They are not automatically run after every transcription.

## 7. Technology Stack

| Area | Technology | Purpose |
|---|---|---|
| Language | Python | Application and model integration |
| UI | Streamlit | Interactive upload, transcript, analysis, and Q&A interface |
| API | FastAPI + Uvicorn | HTTP endpoint for custom-model transcription |
| Deep learning | PyTorch, TorchAudio | BiLSTM model execution and audio transforms |
| Speech recognition | `faster-whisper` | Local Whisper transcription |
| Audio I/O | SoundFile, NumPy | Decode, normalize, and prepare audio |
| LLM integration | Groq | Transcript fusion, structured analysis, and grounded answers |
| Embeddings | Sentence Transformers | Transcript chunk embeddings |
| RAG | LangChain + Chroma | Chunking, vector search, and retrieval |
| Configuration | Streamlit secrets | API key storage |

### Dependency groups

The entries in `requirements.txt` serve different runtime responsibilities:

- **Interface:** `streamlit`
- **Audio and tensor processing:** `torch`, `torchaudio`, `soundfile`, `numpy`
- **Speech recognition:** `faster-whisper`
- **Hosted language model:** `groq`
- **API server:** `fastapi`, `uvicorn`, `python-multipart`
- **Retrieval and embeddings:** `langchain`, `langchain-chroma`, `langchain-huggingface`, `langchain-text-splitters`, `chromadb`, `sentence-transformers`

Some packages are imported lazily inside Streamlit callbacks. This keeps initial page rendering lighter, but the corresponding feature still fails if its package is missing.

## 8. Project Structure

```text
.
├── app.py                    # BiLSTM model, inference, and FastAPI endpoint
├── streamlit_app.py          # Main Streamlit UI and transcript workflows
├── requirements.txt          # Python dependencies
├── 1nfine_tuned_model.pth    # Custom BiLSTM model weights
├── whisper-tiny.en/          # Bundled Whisper model files
├── audio (*.wav)             # Sample audio files
├── .streamlit/
│   ├── config.toml           # Streamlit runtime configuration
│   └── secrets.toml          # Local secrets; ignored by Git
└── .gitignore
```

The local `venv/` directory may exist in a development checkout, but it is an environment directory and should not be recreated from the repository contents when setting up a new machine.

## 9. Installation & Setup

### Prerequisites

- Windows, macOS, or Linux.
- Python 3.10 or newer recommended.
- `pip`.
- At least several gigabytes of free disk space for PyTorch, Whisper, and embedding dependencies.
- Optional NVIDIA GPU with a compatible PyTorch/CUDA installation.
- A Groq API key for transcript fusion, structured analysis, and transcript Q&A.

### Create a virtual environment

Windows PowerShell:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

macOS/Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### Install dependencies

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
```

PyTorch and TorchAudio installation can be platform- and CUDA-specific. If the generic installation does not provide the desired GPU support, install the matching PyTorch/TorchAudio wheels from the official PyTorch installation selector and then install the remaining requirements.

### Installation checks

After installation, verify the key executables:

```bash
python --version
pip show streamlit torch torchaudio faster-whisper fastapi
streamlit --version
```

Verify that these repository artifacts exist before starting:

```text
1nfine_tuned_model.pth
whisper-tiny.en/config.json
whisper-tiny.en/model.bin
whisper-tiny.en/tokenizer.json
whisper-tiny.en/vocabulary.txt
```

Do not copy a virtual environment from another machine. Native packages such as PyTorch, TorchAudio, and Chroma may depend on the operating system, Python version, CPU architecture, or CUDA runtime.

## 10. Environment Configuration

Create `.streamlit/secrets.toml` locally:

```toml
GROQ_API_KEY = "your-groq-api-key"
```

The file is ignored by `.gitignore`; never commit a real API key. The Streamlit app still supports local transcription without this key, but the following features require it:

- Hybrid fusion when both model outputs are available.
- Structured transcript analysis.
- Transcript question answering.

The bundled Whisper model is loaded from `whisper-tiny.en/`. The custom model is loaded from `1nfine_tuned_model.pth` in the repository root.

### Configuration reference

| Setting | Location | Required | Effect |
|---|---|---:|---|
| `GROQ_API_KEY` | `.streamlit/secrets.toml` | Only for LLM features | Enables fusion, analysis, and Q&A |
| Streamlit file watcher | `.streamlit/config.toml` | No | Sets `fileWatcherType = "none"` |
| Custom model path | `app.py` | Yes for BiLSTM | Loads `1nfine_tuned_model.pth` beside the script |
| Whisper model path | `streamlit_app.py` | Yes for Whisper | Loads `whisper-tiny.en` beside the script |

The current implementation does not read a `.env` file and does not define application-specific environment variables for ports, model paths, or model names. Change the source code or add a configuration layer before relying on such settings in deployment automation.

### Secret handling

- Keep `.streamlit/secrets.toml` local.
- Never paste the API key into `README.md`, source files, screenshots, issue reports, or commit messages.
- Rotate the key immediately if it is exposed.
- Treat uploaded audio and transcripts as potentially sensitive personal data.

## 11. Running the Application

### Streamlit application

From the repository root, with the virtual environment activated:

```bash
streamlit run streamlit_app.py
```

Open `http://localhost:8501` in a browser.

### Streamlit workflow in detail

1. The page renders the Caption Craft interface.
2. Upload an audio file in the **Upload Audio** section.
3. Use the audio preview to confirm that the selected file is the intended recording.
4. Select **Transcribe Audio**.
5. Wait for the custom model, Whisper, and optional fusion stages to finish.
6. Read the final transcript and processing metadata.
7. Select **Download Final Transcript** if a plain-text copy is required.
8. Select **Analyze Transcript** to populate the summary and extraction cards.
9. Enter a question and select **Ask Transcript** to retrieve relevant chunks and generate an answer.

### FastAPI application

Start the API with:

```bash
uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

The FastAPI process loads the custom model at startup. If `1nfine_tuned_model.pth` is missing, startup fails with a model-not-found error.

For a development server with automatic reload:

```powershell
uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

For a local network-bound development server:

```powershell
uvicorn app:app --host 0.0.0.0 --port 8000
```

Do not expose the second form to an untrusted network without adding authentication, restricted CORS, upload limits, logging, and other production controls.

### Port changes

If port 8501 is occupied:

```bash
streamlit run streamlit_app.py --server.port 8502
```

If port 8000 is occupied:

```bash
uvicorn app:app --host 127.0.0.1 --port 8001
```

## 12. API Documentation

### `POST /transcribe`

Accepts an uploaded audio file and returns a custom-model transcription.

Example with `curl`:

```bash
curl -X POST "http://127.0.0.1:8000/transcribe" ^
  -H "accept: application/json" ^
  -H "Content-Type: multipart/form-data" ^
  -F "audio=@audio (23).wav"
```

PowerShell equivalent:

```powershell
curl.exe -X POST "http://127.0.0.1:8000/transcribe" `
  -H "accept: application/json" `
  -H "Content-Type: multipart/form-data" `
  -F "audio=@audio (23).wav"
```

Successful response:

```json
{
  "transcription": "recognized text"
}
```

The endpoint reads the upload, converts stereo audio to mono, runs the custom model, removes blank/repeated character predictions, and returns the text. Unlike the Streamlit path, `app.py` does not resample the audio before inference; clients should provide audio in a format compatible with the model’s expected preprocessing.

#### Request details

| Property | Value |
|---|---|
| Method | `POST` |
| Path | `/transcribe` |
| Content type | `multipart/form-data` |
| Form field | `audio` |
| Field type | Uploaded file |
| Authentication | None |
| Response type | JSON object |

The endpoint currently accepts any uploaded file that the SoundFile decoder can read. The filename is not used to select a model. The API does not currently return sample rate, duration, detected language, confidence, timestamps, or model timing.

#### Response details

On success, `transcription` contains a string. An empty string is possible when no non-blank prediction remains after decoding. On processing failure, the implementation catches the exception and returns its string representation in an `error` field. Clients should check which top-level key is present rather than assuming every response is a successful transcription.

#### Example Python client

```python
from pathlib import Path
import requests

audio_path = Path("audio (23).wav")
with audio_path.open("rb") as audio_file:
    response = requests.post(
        "http://127.0.0.1:8000/transcribe",
        files={"audio": (audio_path.name, audio_file, "audio/wav")},
        timeout=300,
    )

response.raise_for_status()
payload = response.json()
print(payload.get("transcription", payload.get("error", "")))
```

The `requests` package is not part of this project’s requirements; install it separately if you use this example client.

Errors currently use a JSON object such as:

```json
{
  "error": "description of the error"
}
```

FastAPI’s automatically generated documentation is available at:

- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

### API integration recommendations

Before using this endpoint beyond local development, add:

- A response model such as `TranscriptionResponse`.
- Explicit HTTP status codes for missing, invalid, and oversized uploads.
- File type and duration validation.
- A maximum request body size.
- Authentication and rate limiting.
- Restricted `allow_origins` values instead of `*`.
- Structured server-side logging without logging raw audio or secrets.
- Consistent audio resampling with the Streamlit path.

## 13. Dataset & Data Sources

- The repository includes several `.wav` files that can be used as sample inputs.
- The custom model weights are stored in `1nfine_tuned_model.pth`.
- The local Whisper model files are stored under `whisper-tiny.en/`.
- The embedding model `sentence-transformers/all-MiniLM-L6-v2` is resolved through the Hugging Face/Sentence Transformers ecosystem when first used and cached locally.
- No training dataset, labels, train/validation split, preprocessing notebook, or reproducible training pipeline is included in this repository.

Because the provenance and license of the bundled audio and custom model are not documented in the source files, users should verify that they have permission to redistribute and process those artifacts.

## 14. Methodology & Implementation

### Audio preprocessing

The Streamlit path decodes the upload as `float32`, averages channels when the input is stereo, converts the result to a PyTorch tensor, and resamples it to 16 kHz. The resulting mono waveform is passed to both recognition stages.

### Custom model

The custom recognizer defines a two-layer bidirectional LSTM with 256 hidden units per direction. Mel spectrogram features use 128 mel bands. The model output is projected to 128 character classes, decoded with an argmax, de-duplicated by collapsing consecutive repeated characters, and cleaned of the `~` marker.

The model’s input sequence is padded or truncated to 300 mel frames in `app.py`. The `predict` function uses a `MelSpectrogram(n_mels=128)` transform, pads shorter inputs with zeros, truncates longer inputs, and passes the resulting tensor through the model. The model is loaded with `map_location=device`, where `device` is CUDA when available and CPU otherwise.

The decoder is intentionally simple: it takes the highest-scoring class at each time step, ignores class `0`, collapses consecutive duplicate characters, removes `~`, and trims surrounding whitespace. It does not implement a language-model beam search or a full CTC blank/repetition decoder.

### Whisper model

The Streamlit app loads the bundled `whisper-tiny.en` model once using Streamlit resource caching. CUDA uses `float16`; CPU uses `int8`. Transcription is configured for English with beam size 5 and voice-activity filtering.

The Whisper model is loaded only when the transcription path needs it. `@st.cache_resource` prevents repeated model construction during normal Streamlit reruns. The model is local to the application process, but the optional Groq stages still send text to the external API.

### Fusion and analysis

Groq receives the two candidate transcripts for reconciliation. It is instructed not to concatenate duplicates or invent information. A second Groq request extracts structured information as JSON. The application validates and normalizes the returned fields before rendering them.

### Retrieval-Augmented Generation

The final transcript is split into 700-character chunks with 100-character overlap. Normalized MiniLM embeddings are stored in an in-memory Chroma collection. The top four similar chunks are sent to Groq with instructions to answer only from the retrieved context.

The collection name includes a short SHA-256-derived suffix of the transcript. This helps separate cached vector stores for different transcript values. Chunks include a one-based `chunk_id` and `source = "final_transcript"` metadata, which the UI uses when displaying retrieved context.

### Session state

The Streamlit app keeps the active workflow in session state rather than a database:

| Key | Meaning |
|---|---|
| `final_transcript` | Current cleaned transcript |
| `transcription_time` | Sum of custom, Whisper, and fusion durations |
| `language` | Language reported by Whisper, normally English |
| `ai_analysis` | Most recent structured analysis |
| `rag_question` | Current question input |

Refreshing or restarting the application can clear this state. There is no cross-user transcript persistence.

## 15. Results & Evaluation

The application displays operational results for each transcription:

- Final transcript.
- Processing time.
- Detected language.
- Word count.
- Transcript quality score from the analysis step.
- Retrieved transcript chunks for RAG answers.

This repository does not include a labeled evaluation dataset, ground-truth transcripts, Word Error Rate (WER), Character Error Rate (CER), latency benchmark, or accuracy comparison between the models. Therefore, no objective accuracy claim is made here. A meaningful evaluation should use a held-out, permissioned dataset representative of the target accents, microphones, noise levels, and vocabulary.

### Recommended evaluation protocol

For a reproducible evaluation, create a manifest containing an audio path, speaker/accent group, duration, and trusted reference transcript. Keep the evaluation set separate from any data used to fine-tune the custom model.

Measure at least:

- **WER:** substitutions, deletions, and insertions at the word level.
- **CER:** character-level errors, useful for short or heavily accented utterances.
- **Latency:** preprocessing, custom-model inference, Whisper inference, fusion, and total wall-clock time.
- **Resource usage:** peak memory and whether CPU or CUDA was used.
- **Fallback behavior:** results with no Groq key, one model unavailable, silence, and invalid audio.
- **Grounding quality:** whether Q&A answers are supported by the displayed retrieved chunks.

Report aggregate values and breakdowns by accent, noise condition, recording device, duration, and speech rate. Do not describe the Streamlit quality score as WER or as a measured accuracy percentage; it is an LLM-generated qualitative assessment of the transcript.

## 16. Limitations

- The application is primarily configured for English speech.
- Recognition quality depends on audio quality, accents, vocabulary, and model coverage.
- Groq features require network access and an API key; transcript content is sent to the configured external service.
- LLM output may still contain transcription or extraction errors despite grounding instructions.
- RAG retrieval is in-memory and scoped to the current transcript/session; it is not a persistent knowledge base.
- The FastAPI endpoint has permissive CORS settings and is not production-hardened.
- The API does not expose authentication, rate limiting, file-size limits, or a formal response schema.
- The FastAPI and Streamlit preprocessing paths are not identical.
- No user accounts, transcript persistence, audit logging, or database are implemented.
- Bundled model and audio artifact licensing/provenance is not specified in the repository.

### Privacy considerations

Audio may contain names, conversations, health information, business information, or other sensitive material. Local model inference does not by itself send audio to Groq, but the resulting transcript is sent when fusion, analysis, or Q&A is requested. Review Groq’s current data handling terms and your organization’s privacy requirements before processing confidential recordings.

The application does not implement deletion controls, retention policies, access control, encryption configuration, or audit trails. Run it only in an environment appropriate for the sensitivity of the audio and transcript.

## Troubleshooting

### `ModuleNotFoundError`

Activate the intended virtual environment and reinstall the requirements:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

The application imports FastAPI through `app.py` during Streamlit transcription, so FastAPI and `python-multipart` are required even when you do not plan to run the standalone API.

### Custom model not found

Run the application from the repository containing `1nfine_tuned_model.pth`, and confirm the filename is exact. `app.py` first checks the model beside the script. It also contains a legacy absolute fallback path from the original development machine; that fallback should not be relied on in a new environment.

### Whisper model not found

Confirm that the complete `whisper-tiny.en` directory exists beside `streamlit_app.py`, including `config.json`, `model.bin`, `tokenizer.json`, and `vocabulary.txt`.

### Groq features are unavailable

Confirm `.streamlit/secrets.toml` contains a non-empty `GROQ_API_KEY`, then restart Streamlit. A key added after the process starts may not be available until the application is restarted or the page is rerun.

### Audio decoding fails

Try a PCM WAV file with a standard sample rate. Confirm the file is not empty or corrupted. Although the uploader lists several formats, the installed decoder and codec support determine whether a particular file can be read.

### CUDA or memory problems

Run on CPU by using a CPU-compatible PyTorch installation. Whisper automatically chooses CPU/int8 when CUDA is unavailable. Large model and embedding downloads can require additional disk space and memory on first use.

### Answers are incomplete or unsupported

Ask questions that refer directly to the transcript, use the displayed retrieved chunks to check the answer, and remember that retrieval only returns the top four similar chunks. If the needed statement is not retrieved, the answer may correctly report that the information was not found.

## Local Validation Checklist

Before sharing a change, perform the smallest relevant checks:

```bash
python -m py_compile app.py streamlit_app.py
git diff --check
```

Then manually validate the affected path:

1. Start Streamlit and confirm the page loads.
2. Transcribe a bundled sample WAV file.
3. Confirm the transcript, timing, language, word count, and download button appear.
4. With `GROQ_API_KEY` configured, run analysis and inspect all structured sections.
5. Ask a transcript question and verify that source chunks are displayed.
6. If the API changed, start Uvicorn and test `POST /transcribe` with a sample file.

The repository currently has no automated test suite, so manual validation is important for changes to model loading, audio preprocessing, UI state, and external API calls.

## 17. Future Scope

1. Add a documented, permissioned benchmark dataset and report WER/CER by accent and noise condition.
2. Align FastAPI preprocessing with the Streamlit 16 kHz pipeline.
3. Add file validation, size limits, MIME checks, authentication, rate limiting, structured HTTP errors, and restricted CORS.
4. Add persistent transcript storage with explicit retention and privacy controls.
5. Add speaker diarization, timestamps, subtitle export, and multi-language support.
6. Add automated tests for preprocessing, decoding, API responses, JSON normalization, and RAG grounding.
7. Add a production deployment configuration and observability.
8. Add a React frontend only if a separate web client is required; it is not part of the current application.

## 18. Contributing

1. Create a feature branch.
2. Keep API keys, personal audio, and generated model/cache files out of commits.
3. Make focused changes and update this README when setup or behavior changes.
4. Run the relevant application path locally before opening a pull request.
5. Include reproduction steps, expected behavior, and validation details in the pull request.

For model or dataset changes, document the source, license/permission, preprocessing, version, and evaluation results.

## 19. License

No license file is currently included in this repository. Until a license is added by the project owner, all rights are reserved by default. Add a `LICENSE` file before redistributing the source code, model weights, sample audio, or derivative artifacts.

## 20. Authors & Acknowledgements

### Authors

The repository does not currently declare an author or maintainer in a metadata file. Add project-owner and maintainer information here when it is finalized.

### Acknowledgements

Caption Craft uses and/or integrates the following open-source and hosted technologies:

- PyTorch and TorchAudio.
- FastAPI and Uvicorn.
- Streamlit.
- `faster-whisper` and the bundled Whisper model.
- Groq API and its configured language model.
- LangChain and Chroma.
- Sentence Transformers and the MiniLM embedding model.
- SoundFile and NumPy.

Review the individual dependency and model licenses before distributing a deployment that includes their artifacts.
