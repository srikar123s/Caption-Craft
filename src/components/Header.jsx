import { useState } from "react";
import {
  AudioLines,
  BarChart3,
  History,
  Moon,
  Settings2,
  Sun,
} from "lucide-react";

function StatusBadge({ health, loading }) {
  if (loading) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <span className="h-2 w-2 animate-pulse rounded-full bg-slate-400" />
        Checking API
      </span>
    );
  }

  if (!health) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
        <span className="h-2 w-2 rounded-full bg-amber-500" />
        API Offline
      </span>
    );
  }

  if (!health.groq_configured) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
        <span className="h-2 w-2 rounded-full bg-amber-500" />
        Set GROQ_API_KEY
      </span>
    );
  }

  const label = health.hybrid_bilstm_enabled
    ? "Hybrid BiLSTM + Whisper"
    : "Whisper Ready";

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/60 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
      <span className="h-2 w-2 rounded-full bg-emerald-500" />
      {label}
    </span>
  );
}

export default function Header({
  health,
  healthLoading,
  theme,
  onToggleTheme,
  whisperModel,
  llmModel,
  onWhisperModelChange,
  onLlmModelChange,
  historyCount,
  onOpenHistory,
  onOpenBenchmark,
}) {
  const [showSettings, setShowSettings] = useState(false);

  const whisperOptions = health?.available_whisper_models || [
    "whisper-large-v3-turbo",
    "whisper-large-v3",
  ];
  const llmOptions = health?.available_llm_models || [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
  ];

  return (
    <header className="relative border-b border-slate-200 pb-5 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-950">
            <AudioLines className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              Caption Craft
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Hybrid Speech Recognition &amp; Transcript Intelligence
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge health={health} loading={healthLoading} />

          <button
            type="button"
            onClick={onOpenHistory}
            title="Transcript history"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="rounded-full bg-slate-200 px-1.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-100">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBenchmark}
            title="Architecture & WER/CER benchmark tool"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Benchmark</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            title="Model settings"
            aria-expanded={showSettings}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              showSettings
                ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label
              htmlFor="whisper-model-select"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Speech Model (Groq Whisper)
            </label>
            <select
              id="whisper-model-select"
              value={whisperModel}
              onChange={(e) => onWhisperModelChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {whisperOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="llm-model-select"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Analysis &amp; Q&amp;A Model (Groq LLM)
            </label>
            <select
              id="llm-model-select"
              value={llmModel}
              onChange={(e) => onLlmModelChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {llmOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </header>
  );
}
