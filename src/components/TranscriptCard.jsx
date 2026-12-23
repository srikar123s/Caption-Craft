import { useState } from "react";
import { Check, ChevronDown, Copy, Download, FileText } from "lucide-react";
import { buildSrt, downloadTextFile, formatShortTime } from "../utils/formatters";

export default function TranscriptCard({
  transcript,
  onTranscriptChange,
  meta,
  segments,
}) {
  const [copied, setCopied] = useState(false);
  const [showSegments, setShowSegments] = useState(false);

  const wordCount = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback not needed for modern browsers
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            2. Final Transcript
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              {meta?.mode === "hybrid-bilstm-whisper"
                ? "Hybrid BiLSTM + Whisper"
                : "Groq Whisper"}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {meta?.language || "en"}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {meta?.processing_time_sec ?? 0}s
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {wordCount} words
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile("caption_craft_transcription.txt", transcript)
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FileText className="h-3.5 w-3.5" />
            .txt
          </button>
          {segments.length > 0 && (
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  "caption_craft_subtitles.srt",
                  buildSrt(segments),
                  "application/x-subrip;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              .srt
            </button>
          )}
        </div>
      </div>

      <textarea
        value={transcript}
        onChange={(e) => onTranscriptChange(e.target.value)}
        rows={6}
        aria-label="Final transcript"
        className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-sm leading-relaxed text-slate-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
      />

      {segments.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowSegments((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showSegments ? "rotate-180" : ""}`}
            />
            {showSegments ? "Hide" : "Show"} timestamped segments ({segments.length})
          </button>

          {showSegments && (
            <div className="mt-2.5 max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {segments.map((seg, i) => (
                <div
                  key={`${seg.start}-${i}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <span className="mr-2 font-mono font-semibold text-blue-600 dark:text-blue-400">
                    [{formatShortTime(seg.start)} → {formatShortTime(seg.end)}]
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">{seg.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
