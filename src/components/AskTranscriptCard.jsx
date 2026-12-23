import { useState } from "react";
import { AlertCircle, ChevronDown, Loader2, Search } from "lucide-react";

const SAMPLE_QUESTIONS = [
  "What are the main points discussed?",
  "What action items or deadlines were mentioned?",
  "What numbers, dates, or names were mentioned?",
];

export default function AskTranscriptCard({
  question,
  onQuestionChange,
  onAsk,
  asking,
  result,
  error,
}) {
  const [showSources, setShowSources] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    onAsk();
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          4. Ask Your Transcript
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Retrieves the top relevant transcript chunks (BM25) before answering strictly from context.
        </p>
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

      <form onSubmit={handleSubmit} className="flex flex-wrap gap-2.5">
        <input
          type="text"
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder="Ask a question grounded in the transcript..."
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

      {result && (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
              Grounded Answer
            </h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800 dark:text-slate-100">
              {result.answer}
            </p>
          </div>

          {result.sources?.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowSources((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${showSources ? "rotate-180" : ""}`}
                />
                {showSources ? "Hide" : "Show"} retrieved transcript context (
                {result.sources.length} chunks)
              </button>

              {showSources && (
                <div className="mt-2.5 space-y-2">
                  {result.sources.map((src) => (
                    <div
                      key={src.chunk_id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="mb-1 flex items-center justify-between font-medium text-blue-600 dark:text-blue-400">
                        <span>Transcript Chunk {src.chunk_id}</span>
                        <span>BM25: {src.score}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{src.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
