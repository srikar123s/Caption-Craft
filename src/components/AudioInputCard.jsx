import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, Mic, Radio, Square, Upload } from "lucide-react";
import { MAX_UPLOAD_BYTES, formatBytes, formatShortTime } from "../utils/formatters";

const LANGUAGES = [
  { code: "en", label: "English (en)", bcp47: "en-IN" },
  { code: "auto", label: "Auto-detect", bcp47: "en-US" },
  { code: "hi", label: "Hindi (hi)", bcp47: "hi-IN" },
  { code: "te", label: "Telugu (te)", bcp47: "te-IN" },
  { code: "ta", label: "Tamil (ta)", bcp47: "ta-IN" },
  { code: "es", label: "Spanish (es)", bcp47: "es-ES" },
  { code: "fr", label: "French (fr)", bcp47: "fr-FR" },
];

export default function AudioInputCard({
  file,
  language,
  onLanguageChange,
  onFileSelect,
  onTranscribe,
  transcribing,
  progress,
  error,
  audioRef,
  onAudioTimeUpdate,
}) {
  const inputRef = useRef(null);
  const recorderRef = useRef(null);
  const recognitionRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const [dragOver, setDragOver] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [liveCaptionsEnabled, setLiveCaptionsEnabled] = useState(true);
  const [liveCaptionText, setLiveCaptionText] = useState("");
  const [localError, setLocalError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  function validateAndPick(candidate) {
    setLocalError("");
    if (!candidate) return;
    if (candidate.size > MAX_UPLOAD_BYTES) {
      setLocalError(
        `File is ${formatBytes(candidate.size)}. Maximum supported upload size is 50 MB.`
      );
      return;
    }
    onFileSelect(candidate);
  }

  function startLiveRecognition() {
    const SpeechRec =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec || !liveCaptionsEnabled) return;

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      const langMeta = LANGUAGES.find((l) => l.code === language);
      rec.lang = langMeta?.bcp47 || "en-US";

      let finalText = "";
      rec.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalText += `${piece} `;
          } else {
            interim += piece;
          }
        }
        setLiveCaptionText(`${finalText}${interim}`.trim());
      };
      rec.onerror = () => {
        // Non-fatal: final Whisper transcription still runs on stop.
      };
      rec.start();
      recognitionRef.current = rec;
    } catch {
      recognitionRef.current = null;
    }
  }

  function stopLiveRecognition() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
  }

  async function toggleRecording() {
    setLocalError("");

    if (recording && recorderRef.current) {
      stopLiveRecognition();
      recorderRef.current.stop();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setLocalError("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      setLiveCaptionText("");

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        stopLiveRecognition();
        setRecording(false);
        setRecordSeconds(0);

        const mimeType = recorder.mimeType || "audio/webm";
        const ext = mimeType.includes("ogg")
          ? "ogg"
          : mimeType.includes("mp4")
          ? "m4a"
          : "webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const recordedFile = new File([blob], `recording-${Date.now()}.${ext}`, {
          type: mimeType,
        });
        validateAndPick(recordedFile);
      };

      recorder.start();
      startLiveRecognition();
      const startedAt = Date.now();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds((Date.now() - startedAt) / 1000);
      }, 250);
    } catch (err) {
      setLocalError(`Could not access microphone: ${err.message}`);
    }
  }

  const activeError = localError || error;
  const speechSupported =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  return (
    <section id="workspace-upload" className="cc-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#12241d] dark:text-[#f4f1ea]">
            1. Upload or Record Audio
          </h2>
          <p className="mt-0.5 text-sm text-[#4f655b] dark:text-[#98b0a5]">
            WAV, MP3, M4A, FLAC, OGG, or WebM · supports up to{" "}
            <strong className="font-semibold text-[#16362b] dark:text-[#f0bc5e]">
              50 MB
            </strong>{" "}
            (files &gt;4 MB are auto-chunked in your browser).
          </p>
        </div>

        <label className="sr-only" htmlFor="language-select">
          Speech Language
        </label>
        <select
          id="language-select"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          className="cc-input px-3 py-1.5 text-sm"
        >
          {LANGUAGES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          validateAndPick(e.dataTransfer.files?.[0]);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-9 text-center transition ${
          dragOver
            ? "border-[#e5a93c] bg-[#e5a93c]/10"
            : "border-[#1a2f27]/20 bg-[#f7f4ec]/70 hover:border-[#a9630c]/50 dark:border-white/15 dark:bg-[#08100d]/60 dark:hover:border-[#e5a93c]/45"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".wav,.mp3,.m4a,.flac,.ogg,.webm,.mp4,.mpeg,.mpga,audio/*"
          className="hidden"
          onChange={(e) => validateAndPick(e.target.files?.[0])}
        />
        <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#e5a93c]/15 text-[#a9630c] dark:text-[#f0bc5e]">
          <Upload className="h-5 w-5" />
        </div>
        <p className="text-sm font-medium text-[#12241d] dark:text-[#f4f1ea]">
          Drop an audio file here, or{" "}
          <span className="text-[#a9630c] underline dark:text-[#f0bc5e]">browse</span>
        </p>
        <p className="mt-1 text-xs text-[#587065] dark:text-[#88a497]">
          Up to 50 MB · auto-resampled to 16 kHz mono WAV when chunked
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={toggleRecording}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
            recording
              ? "border-rose-400 bg-rose-50 text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/15 dark:text-rose-300"
              : "border-[#1a2f27]/15 bg-white text-[#1d322a] hover:border-[#a9630c]/40 dark:border-white/12 dark:bg-[#14241e] dark:text-[#ece8df] dark:hover:border-[#e5a93c]/40"
          }`}
        >
          {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {recording ? "Stop Recording" : "Record Mic"}
        </button>

        {speechSupported && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#4f655b] dark:text-[#98b0a5]">
            <input
              type="checkbox"
              checked={liveCaptionsEnabled}
              onChange={(e) => setLiveCaptionsEnabled(e.target.checked)}
              disabled={recording}
              className="rounded accent-[#2fb886]"
            />
            Live preview captions
          </label>
        )}

        {recording && (
          <span className="inline-flex items-center gap-1.5 font-mono text-sm font-medium text-rose-600 dark:text-rose-400">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            {formatShortTime(recordSeconds)}
          </span>
        )}

        <button
          type="button"
          onClick={onTranscribe}
          disabled={!file || transcribing || recording}
          className="cc-btn-primary flex-1"
        >
          {transcribing && <Loader2 className="h-4 w-4 animate-spin" />}
          {transcribing ? progress?.label || "Transcribing..." : "Transcribe Audio"}
        </button>
      </div>

      {transcribing && progress && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-[#1a2f27]/10 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2fb886] to-[#e5a93c] transition-all duration-300"
              style={{ width: `${Math.max(5, Math.min(100, progress.percent || 10))}%` }}
            />
          </div>
        </div>
      )}

      {recording && liveCaptionsEnabled && (
        <div className="mt-4 rounded-xl border border-[#2fb886]/35 bg-[#2fb886]/10 p-3 text-sm">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#146548] dark:text-[#5fd3a7]">
            Live Caption Preview
          </p>
          <p className="text-[#12241d] dark:text-[#f4f1ea]">
            {liveCaptionText || "Listening... start speaking."}
          </p>
        </div>
      )}

      {file && previewUrl && (
        <div className="cc-subcard mt-4 p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-semibold text-[#12241d] dark:text-[#f4f1ea]">
              {file.name}
            </span>
            <span className="shrink-0 text-[#587065] dark:text-[#8ea99c]">
              {formatBytes(file.size)}
              {file.size > 4 * 1024 * 1024 ? " · will auto-chunk" : ""}
            </span>
          </div>
          <audio
            ref={audioRef}
            src={previewUrl}
            controls
            preload="metadata"
            onTimeUpdate={(e) => onAudioTimeUpdate?.(e.currentTarget.currentTime)}
            className="h-9 w-full"
          />
        </div>
      )}

      {activeError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{activeError}</span>
        </div>
      )}
    </section>
  );
}
