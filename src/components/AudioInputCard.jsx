import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2, Mic, Square, Upload } from "lucide-react";
import { MAX_UPLOAD_BYTES, formatBytes, formatShortTime } from "../utils/formatters";

const LANGUAGES = [
  { code: "en", label: "English (en)" },
  { code: "auto", label: "Auto-detect" },
  { code: "hi", label: "Hindi (hi)" },
  { code: "te", label: "Telugu (te)" },
  { code: "ta", label: "Tamil (ta)" },
  { code: "es", label: "Spanish (es)" },
  { code: "fr", label: "French (fr)" },
];

export default function AudioInputCard({
  file,
  language,
  onLanguageChange,
  onFileSelect,
  onTranscribe,
  transcribing,
  error,
}) {
  const inputRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const [dragOver, setDragOver] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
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
    };
  }, []);

  function validateAndPick(candidate) {
    setLocalError("");
    if (!candidate) return;
    if (candidate.size > MAX_UPLOAD_BYTES) {
      setLocalError(
        `File is ${formatBytes(candidate.size)}. Vercel Serverless uploads are limited to 4.5 MB — please trim or compress to MP3/M4A.`
      );
      return;
    }
    onFileSelect(candidate);
  }

  async function toggleRecording() {
    setLocalError("");

    if (recording && recorderRef.current) {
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
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) clearInterval(timerRef.current);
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

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            1. Upload or Record Audio
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            WAV, MP3, M4A, FLAC, OGG, or WebM · up to 4.5 MB on Vercel Serverless.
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
          16 kHz WAV / MP3 / M4A recommended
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

        {recording && (
          <span className="font-mono text-sm font-medium text-rose-600 dark:text-rose-400">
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
          {transcribing ? "Transcribing..." : "Transcribe Audio"}
        </button>
      </div>

      {file && previewUrl && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
              {file.name}
            </span>
            <span className="shrink-0 text-slate-500 dark:text-slate-400">
              {formatBytes(file.size)}
            </span>
          </div>
          <audio src={previewUrl} controls preload="metadata" className="h-9 w-full" />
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
