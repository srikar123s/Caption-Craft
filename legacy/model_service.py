"""
Decoupled BiLSTM speech recognition model service for local inference.

Shared by both ``app.py`` (FastAPI) and ``streamlit_app.py`` (Streamlit)
so Streamlit no longer needs to import FastAPI or load the API app.
"""

from __future__ import annotations

import io
import os
from pathlib import Path
from typing import Optional, Tuple

import numpy as np
import soundfile as sf
import torch
import torch.nn as nn
from torchaudio.transforms import MelSpectrogram, Resample

TARGET_SAMPLE_RATE = 16000
MAX_FRAMES = 300


# =========================================================
# DEVICE
# =========================================================

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")


# =========================================================
# MODEL DEFINITION
# =========================================================

class SpeechRecognitionModel(nn.Module):
    def __init__(
        self,
        input_dim: int = 128,
        hidden_dim: int = 256,
        output_dim: int = 128,
    ):
        super().__init__()
        self.lstm = nn.LSTM(
            input_dim,
            hidden_dim,
            batch_first=True,
            bidirectional=True,
            num_layers=2,
        )
        self.fc = nn.Linear(hidden_dim * 2, output_dim)

    def forward(self, x: torch.Tensor, input_lengths: torch.Tensor) -> torch.Tensor:
        x = x.transpose(1, 2)
        x_packed = nn.utils.rnn.pack_padded_sequence(
            x,
            input_lengths.cpu(),
            batch_first=True,
            enforce_sorted=False,
        )
        packed_out, _ = self.lstm(x_packed)
        out, _ = nn.utils.rnn.pad_packed_sequence(packed_out, batch_first=True)
        return self.fc(out)


# =========================================================
# LAZY SINGLETON MODEL & TRANSFORMS
# =========================================================

_model: Optional[SpeechRecognitionModel] = None
_mel_transform: Optional[MelSpectrogram] = None
_model_path_used: Optional[Path] = None


def resolve_model_path() -> Path:
    """Resolve the BiLSTM checkpoint path from env var or repository root."""
    env_path = os.getenv("CUSTOM_MODEL_PATH", "").strip()
    if env_path:
        candidate = Path(env_path).expanduser().resolve()
        if candidate.exists():
            return candidate
        raise FileNotFoundError(
            f"CUSTOM_MODEL_PATH does not exist: {candidate}"
        )

    here = Path(__file__).resolve().parent
    for candidate in (here / "1nfine_tuned_model.pth", here.parent / "1nfine_tuned_model.pth"):
        if candidate.exists():
            return candidate

    raise FileNotFoundError(
        f"BiLSTM model checkpoint not found in {here} or {here.parent}. "
        f"Place 1nfine_tuned_model.pth in the project root or set CUSTOM_MODEL_PATH."
    )


def load_model() -> Tuple[SpeechRecognitionModel, MelSpectrogram]:
    """Load the BiLSTM model and MelSpectrogram transform once per process."""
    global _model, _mel_transform, _model_path_used

    if _model is not None and _mel_transform is not None:
        return _model, _mel_transform

    model_path = resolve_model_path()
    model = SpeechRecognitionModel().to(device)

    try:
        state_dict = torch.load(
            model_path,
            map_location=device,
            weights_only=True,
        )
    except TypeError:
        # Compatibility fallback for older PyTorch versions without weights_only
        state_dict = torch.load(model_path, map_location=device)

    model.load_state_dict(state_dict)
    model.eval()

    mel_transform = MelSpectrogram(
        sample_rate=TARGET_SAMPLE_RATE,
        n_mels=128,
    ).to(device)

    _model = model
    _mel_transform = mel_transform
    _model_path_used = model_path
    return _model, _mel_transform


# =========================================================
# AUDIO PREPROCESSING
# =========================================================

def preprocess_waveform(
    audio_data: np.ndarray,
    sample_rate: int,
    target_sample_rate: int = TARGET_SAMPLE_RATE,
) -> torch.Tensor:
    """Convert raw audio array to mono float32 tensor resampled to 16 kHz."""
    arr = np.asarray(audio_data, dtype=np.float32)

    if arr.size == 0:
        raise ValueError("Audio file contains no samples.")

    # Stereo / multi-channel -> mono
    if arr.ndim == 2:
        arr = arr.mean(axis=1)
    elif arr.ndim > 2:
        raise ValueError(f"Unsupported audio array shape: {arr.shape}")

    waveform = torch.from_numpy(arr).float().unsqueeze(0)

    if sample_rate != target_sample_rate:
        resampler = Resample(
            orig_freq=int(sample_rate),
            new_freq=target_sample_rate,
        )
        waveform = resampler(waveform)

    return waveform


def decode_ctc_greedy(pred_indices: np.ndarray) -> str:
    """
    Standard CTC greedy decoding for ASCII output IDs (0 = blank).

    Collapses consecutive duplicate indices FIRST, then removes blanks (0)
    so legitimate double letters separated by a blank (e.g. l, 0, l -> ll)
    are preserved.
    """
    collapsed = []
    prev_idx = None
    for raw_idx in pred_indices:
        idx = int(raw_idx)
        if idx != prev_idx:
            collapsed.append(idx)
            prev_idx = idx

    chars = [chr(idx) for idx in collapsed if 0 < idx < 128]
    return "".join(chars).replace("~", "").strip()


# =========================================================
# INFERENCE
# =========================================================

def predict(waveform: torch.Tensor) -> str:
    """
    Run BiLSTM speech recognition on a 16 kHz mono waveform tensor of shape
    (1, num_samples).

    Audio longer than MAX_FRAMES (~3.74 s at 16 kHz / hop=200) is processed
    in non-overlapping windows instead of being silently truncated.
    """
    model, mel_transform = load_model()

    if waveform.ndim == 1:
        waveform = waveform.unsqueeze(0)

    waveform = waveform.float().to(device)

    with torch.no_grad():
        mel_spec = mel_transform(waveform).squeeze(0)  # (128, T)
        total_frames = mel_spec.shape[1]

        if total_frames == 0:
            return ""

        chunks = []
        for start in range(0, total_frames, MAX_FRAMES):
            chunk = mel_spec[:, start : start + MAX_FRAMES]
            actual_len = chunk.shape[1]
            if actual_len < MAX_FRAMES:
                pad = torch.zeros(
                    128,
                    MAX_FRAMES - actual_len,
                    device=device,
                    dtype=chunk.dtype,
                )
                chunk = torch.cat((chunk, pad), dim=1)

            input_length = torch.tensor([actual_len], device=device)
            output = model(chunk.unsqueeze(0), input_length)
            pred = torch.argmax(output, dim=2)[0].cpu().numpy()
            decoded = decode_ctc_greedy(pred)
            if decoded:
                chunks.append(decoded)

    return " ".join(chunks).strip()


def predict_audio_bytes(audio_bytes: bytes) -> Tuple[str, int]:
    """Decode audio bytes, resample to 16 kHz mono, and run BiLSTM inference."""
    if not audio_bytes:
        raise ValueError("Uploaded audio file is empty.")

    audio_data, sample_rate = sf.read(io.BytesIO(audio_bytes), dtype="float32")
    waveform = preprocess_waveform(audio_data, sample_rate, TARGET_SAMPLE_RATE)
    text = predict(waveform)
    return text, TARGET_SAMPLE_RATE


def get_model_info() -> dict:
    """Return lightweight status metadata without crashing if weights are missing."""
    return {
        "device": str(device),
        "target_sample_rate": TARGET_SAMPLE_RATE,
        "max_frames_per_window": MAX_FRAMES,
        "model_loaded": _model is not None,
        "model_path": str(_model_path_used) if _model_path_used else None,
    }
