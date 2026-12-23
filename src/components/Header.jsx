import { AudioLines, Moon, Sun } from "lucide-react";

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

export default function Header({ health, healthLoading, theme, onToggleTheme }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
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

      <div className="flex items-center gap-2.5">
        <StatusBadge health={health} loading={healthLoading} />
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
