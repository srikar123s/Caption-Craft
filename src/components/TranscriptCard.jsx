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
    <section className="cc-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#12241d] dark:text-[#f4f1ea]">
            2. Final Transcript
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[#2fb886]/15 px-2.5 py-0.5 font-semibold text-[#146548] dark:text-[#5fd3a7]">
              {meta?.mode === "hybrid-bilstm-whisper"
                ? "Hybrid BiLSTM + Whisper"
                : "Groq Whisper"}
            </span>
            <span className="rounded-full bg-[#1a2f27]/8 px-2.5 py-0.5 text-[#3f564b] dark:bg-white/10 dark:text-[#b4c8be]">
              {meta?.language || "en"}
            </span>
            <span className="rounded-full bg-[#1a2f27]/8 px-2.5 py-0.5 text-[#3f564b] dark:bg-white/10 dark:text-[#b4c8be]">
              {meta?.processing_time_sec ?? 0}s
            </span>
            <span className="rounded-full bg-[#1a2f27]/8 px-2.5 py-0.5 text-[#3f564b] dark:bg-white/10 dark:text-[#b4c8be]">
              {wordCount} words
            </span>
            {meta?.chunks_processed > 1 && (
              <span className="rounded-full bg-[#e5a93c]/20 px-2.5 py-0.5 font-semibold text-[#8a4f06] dark:text-[#f0bc5e]">
                {meta.chunks_processed} chunks merged
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleCopy} className="cc-btn-secondary py-1.5">
            {copied ? <Check className="h-3.5 w-3.5 text-[#2fb886]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile("caption_craft_transcription.txt", transcript)}
            className="cc-btn-secondary py-1.5"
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
                className="cc-btn-secondary py-1.5"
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
                className="cc-btn-secondary py-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                .vtt
              </button>
            </>
          )}
        </div>
      </div>

      {/* Search bar */}
      <div className="cc-input mb-3 flex items-center gap-2 px-3 py-1.5">
        <Search className="h-4 w-4 text-[#6d8579]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search inside transcript..."
          className="w-full bg-transparent text-sm text-[#12241d] outline-none placeholder:text-[#6d8579] dark:text-[#f4f1ea]"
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
                        ? "border-[#e5a93c] bg-[#e5a93c]/15"
                        : "border-[#1a2f27]/10 bg-[#f7f4ec]/80 hover:border-[#a9630c]/35 dark:border-white/8 dark:bg-[#08100d]/70 dark:hover:border-[#e5a93c]/35"
                    } ${canSeek ? "cursor-pointer" : "cursor-default"}`}
                  >
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono font-semibold text-[#a9630c] dark:text-[#f0bc5e]">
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
