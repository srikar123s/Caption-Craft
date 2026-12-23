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
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            1. Upload or Record Audio
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            WAV, MP3, M4A, FLAC, OGG, or WebM · supports up to{" "}
            <strong className="font-medium text-slate-700 dark:text-slate-200">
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
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition ${
          dragOver
            ? "border-blue-500 bg-blue-50 dark:bg-blue-500/10"
            : "border-slate-300 bg-slate-50/70 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-slate-600"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".wav,.mp3,.m4a,.flac,.ogg,.webm,.mp4,.mpeg,.mpga,audio/*"
          className="hidden"
          onChange={(e) => validateAndPick(e.target.files?.[0])}
        />
        <Upload className="mb-2 h-6 w-6 text-slate-500 dark:text-slate-400" />
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
          Drop an audio file here, or{" "}
          <span className="text-blue-600 underline dark:text-blue-400">browse</span>
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Up to 50 MB · auto-resampled to 16 kHz mono WAV when chunked
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={toggleRecording}
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition ${
            recording
              ? "border-rose-400 bg-rose-50 text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/15 dark:text-rose-300"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          }`}
        >
          {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {recording ? "Stop Recording" : "Record Mic"}
        </button>

        {speechSupported && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={liveCaptionsEnabled}
              onChange={(e) => setLiveCaptionsEnabled(e.target.checked)}
              disabled={recording}
              className="rounded border-slate-300 accent-blue-600"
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
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          {transcribing && <Loader2 className="h-4 w-4 animate-spin" />}
          {transcribing ? progress?.label || "Transcribing..." : "Transcribe Audio"}
        </button>
      </div>

      {transcribing && progress && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300 dark:bg-blue-500"
              style={{ width: `${Math.max(5, Math.min(100, progress.percent || 10))}%` }}
            />
          </div>
        </div>
      )}

      {recording && liveCaptionsEnabled && (
        <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-sm dark:border-blue-500/30 dark:bg-blue-500/10">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
            Live Caption Preview
          </p>
          <p className="text-slate-800 dark:text-slate-100">
            {liveCaptionText || "Listening... start speaking."}
          </p>
        </div>
      )}

      {file && previewUrl && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
              {file.name}
            </span>
            <span className="shrink-0 text-slate-500 dark:text-slate-400">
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
