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
      <span className="inline-flex items-center gap-2 rounded-full border border-[#1a2f27]/12 bg-white px-3 py-1 text-xs font-medium text-[#4f655b] dark:border-white/10 dark:bg-[#14241e] dark:text-[#b4c8be]">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#e5a93c]" />
        Checking API
      </span>
    );
  }

  if (!health) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-[#e5a93c]/40 bg-[#e5a93c]/12 px-3 py-1 text-xs font-medium text-[#8a4f06] dark:text-[#f0bc5e]">
        <span className="h-2 w-2 rounded-full bg-[#e5a93c]" />
        API Offline
      </span>
    );
  }

  if (!health.groq_configured) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-[#e5a93c]/40 bg-[#e5a93c]/12 px-3 py-1 text-xs font-medium text-[#8a4f06] dark:text-[#f0bc5e]">
        <span className="h-2 w-2 rounded-full bg-[#e5a93c]" />
        Set GROQ_API_KEY
      </span>
    );
  }

  const label = health.hybrid_bilstm_enabled
    ? "Hybrid BiLSTM + Whisper"
    : "Whisper Ready";

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[#2fb886]/35 bg-[#2fb886]/12 px-3 py-1 text-xs font-semibold text-[#146548] dark:border-[#2fb886]/35 dark:bg-[#2fb886]/15 dark:text-[#5fd3a7]">
      <span className="h-2 w-2 rounded-full bg-[#2fb886]" />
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
    <header className="relative pb-2">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#16362b] text-[#f0bc5e] shadow-sm dark:bg-[#e5a93c] dark:text-[#0b1511]">
            <AudioLines className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#12241d] dark:text-[#f4f1ea]">
              Caption Craft
            </h1>
            <p className="text-xs font-medium text-[#566d62] dark:text-[#8ea99c]">
              Speech Recognition Studio · v3.1
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge health={health} loading={healthLoading} />

          <button
            type="button"
            onClick={onOpenHistory}
            title="Transcript history"
            className="cc-btn-secondary h-8 py-0"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="rounded-full bg-[#e5a93c]/25 px-1.5 text-[10px] font-bold text-[#7c4704] dark:bg-[#e5a93c]/25 dark:text-[#f0bc5e]">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBenchmark}
            title="Architecture & WER/CER benchmark tool"
            className="cc-btn-secondary h-8 py-0"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Benchmark</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            title="Model settings"
            aria-expanded={showSettings}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
              showSettings
                ? "border-[#e5a93c] bg-[#e5a93c]/18 text-[#8a4f06] dark:text-[#f0bc5e]"
                : "border-[#1a2f27]/15 bg-white text-[#1d322a] hover:border-[#a9630c]/40 dark:border-white/12 dark:bg-[#14241e] dark:text-[#ece8df] dark:hover:border-[#e5a93c]/40"
            }`}
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#1a2f27]/15 bg-white text-[#1d322a] transition hover:border-[#a9630c]/40 dark:border-white/12 dark:bg-[#14241e] dark:text-[#ece8df] dark:hover:border-[#e5a93c]/40"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="cc-card mt-4 grid gap-3 p-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="whisper-model-select"
              className="mb-1 block text-xs font-semibold text-[#3f564b] dark:text-[#b4c8be]"
            >
              Speech Model (Groq Whisper)
            </label>
            <select
              id="whisper-model-select"
              value={whisperModel}
              onChange={(e) => onWhisperModelChange(e.target.value)}
              className="cc-input w-full px-3 py-1.5 text-sm"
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
              className="mb-1 block text-xs font-semibold text-[#3f564b] dark:text-[#b4c8be]"
            >
              Analysis &amp; Q&amp;A Model (Groq LLM)
            </label>
            <select
              id="llm-model-select"
              value={llmModel}
              onChange={(e) => onLlmModelChange(e.target.value)}
              className="cc-input w-full px-3 py-1.5 text-sm"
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
