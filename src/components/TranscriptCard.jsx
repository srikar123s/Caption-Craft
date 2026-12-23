import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Play,
  Search,
  X,
} from "lucide-react";
import {
  buildSrt,
  buildVtt,
  downloadTextFile,
  formatShortTime,
} from "../utils/formatters";

function HighlightedText({ text, query }) {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;

  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark
            key={idx}
            className="rounded bg-amber-200 px-0.5 text-slate-950 dark:bg-amber-400/80"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

export default function TranscriptCard({
  transcript,
  onTranscriptChange,
  meta,
  segments,
  currentTime = 0,
  onSeekAudio,
  canSeek = false,
}) {
  const [copied, setCopied] = useState(false);
  const [showSegments, setShowSegments] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const wordCount = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;

  const matchCount = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return 0;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = transcript.match(new RegExp(escaped, "gi"));
    return matches ? matches.length : 0;
  }, [transcript, searchQuery]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable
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
            {meta?.chunks_processed > 1 && (
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                {meta.chunks_processed} chunks merged
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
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
            <>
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
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    "caption_craft_subtitles.vtt",
                    buildVtt(segments),
                    "text/vtt;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                .vtt
              </button>
            </>
          )}
        </div>
      </div>

      {/* Search bar */}
      <div className="mb-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search inside transcript..."
          className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
        />
        {searchQuery && (
          <>
            <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
              {matchCount} {matchCount === 1 ? "match" : "matches"}
            </span>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {searchQuery.trim() ? (
        <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
          <HighlightedText text={transcript} query={searchQuery} />
        </div>
      ) : (
        <textarea
          value={transcript}
          onChange={(e) => onTranscriptChange(e.target.value)}
          rows={6}
          aria-label="Final transcript"
          className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-sm leading-relaxed text-slate-800 outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
        />
      )}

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
            {showSegments ? "Hide" : "Show"} synced timestamps ({segments.length})
            {canSeek ? " · click any line to jump audio" : ""}
          </button>

          {showSegments && (
            <div className="mt-2.5 max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {segments.map((seg, i) => {
                const isActive =
                  canSeek && currentTime >= seg.start && currentTime < seg.end;
                return (
                  <button
                    key={`${seg.start}-${i}`}
                    type="button"
                    disabled={!canSeek}
                    onClick={() => onSeekAudio?.(seg.start)}
                    className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                      isActive
                        ? "border-blue-500 bg-blue-50 dark:border-blue-500/70 dark:bg-blue-500/15"
                        : "border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700"
                    } ${canSeek ? "cursor-pointer" : "cursor-default"}`}
                  >
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono font-semibold text-blue-600 dark:text-blue-400">
                      {canSeek && <Play className="h-3 w-3" />}
                      [{formatShortTime(seg.start)} → {formatShortTime(seg.end)}]
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      <HighlightedText text={seg.text} query={searchQuery} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
