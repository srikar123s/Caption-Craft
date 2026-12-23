import { useState } from "react";
import { AlertCircle, ChevronDown, Loader2, Search, Trash2 } from "lucide-react";

const SAMPLE_QUESTIONS = [
  "What are the main points discussed?",
  "What action items or deadlines were mentioned?",
  "What numbers, dates, or names were mentioned?",
];

function AnswerWithCitations({ text, onCitationClick }) {
  const parts = String(text || "").split(/(\[Chunk\s+\d+\])/gi);
  return (
    <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800 dark:text-slate-100">
      {parts.map((part, idx) => {
        const match = part.match(/^\[Chunk\s+(\d+)\]$/i);
        if (match) {
          const chunkId = Number(match[1]);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onCitationClick(chunkId)}
              className="mx-0.5 inline-flex items-center rounded bg-blue-600/15 px-1.5 py-0.5 text-xs font-semibold text-blue-700 hover:bg-blue-600/25 dark:bg-blue-400/20 dark:text-blue-300"
            >
              Chunk {chunkId}
            </button>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </p>
  );
}

export default function AskTranscriptCard({
  question,
  onQuestionChange,
  onAsk,
  onClearChat,
  asking,
  messages = [],
  lastSources = [],
  error,
}) {
  const [showSources, setShowSources] = useState(false);
  const [highlightedChunk, setHighlightedChunk] = useState(null);

  function handleSubmit(e) {
    e.preventDefault();
    onAsk();
  }

  function handleCitationClick(chunkId) {
    setShowSources(true);
    setHighlightedChunk(chunkId);
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            4. Ask Your Transcript
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Multi-turn chat grounded in retrieved BM25 transcript chunks.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setHighlightedChunk(null);
              onClearChat();
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <Trash2 className="h-3 w-3" />
            Clear chat
          </button>
        )}
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {SAMPLE_QUESTIONS.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => onQuestionChange(sample)}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600 transition hover:border-blue-400 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-blue-500"
          >
            {sample}
          </button>
        ))}
      </div>

      {messages.length > 0 && (
        <div className="mb-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-3.5 ${
                msg.role === "user"
                  ? "ml-6 border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80"
                  : "mr-6 border-blue-200 bg-blue-50/70 dark:border-blue-500/30 dark:bg-blue-500/10"
              }`}
            >
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {msg.role === "user" ? "You" : "Caption Craft"}
              </p>
              {msg.role === "assistant" ? (
                <AnswerWithCitations
                  text={msg.content}
                  onCitationClick={handleCitationClick}
                />
              ) : (
                <p className="text-sm text-slate-800 dark:text-slate-100">
                  {msg.content}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-wrap gap-2.5">
        <input
          type="text"
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder="Ask a question or follow-up grounded in the transcript..."
          className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
        <button
          type="submit"
          disabled={asking || !question.trim()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          {asking ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          {asking ? "Searching..." : "Ask"}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {lastSources.length > 0 && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowSources((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showSources ? "rotate-180" : ""}`}
            />
            {showSources ? "Hide" : "Show"} retrieved transcript context (
            {lastSources.length} chunks)
          </button>

          {showSources && (
            <div className="mt-2.5 space-y-2">
              {lastSources.map((src) => {
                const active = highlightedChunk === src.chunk_id;
                return (
                  <div
                    key={src.chunk_id}
                    className={`rounded-lg border p-3 text-xs transition ${
                      active
                        ? "border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-500/15"
                        : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between font-medium text-blue-600 dark:text-blue-400">
                      <span>Transcript Chunk {src.chunk_id}</span>
                      <span>BM25: {src.score}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{src.text}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
