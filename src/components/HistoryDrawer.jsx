import { Trash2, X } from "lucide-react";

export default function HistoryDrawer({
  open,
  items,
  onClose,
  onSelect,
  onDelete,
  onClearAll,
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Transcript history"
        className="flex h-full w-full max-w-md flex-col border-l border-[#1a2f27]/15 bg-[#faf8f2] shadow-xl dark:border-[#e5a93c]/15 dark:bg-[#0f1b16]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Transcript History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Saved locally in your browser (up to 20 items)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {items.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400 dark:text-slate-500">
              No saved transcripts yet.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {item.fileName || "Untitled audio"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {new Date(item.createdAt).toLocaleString()} ·{" "}
                      {item.transcript.trim().split(/\s+/).length} words
                      {item.analysis ? " · Analyzed" : ""}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                      {item.transcript}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label="Delete history item"
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 p-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClearAll}
              className="w-full rounded-lg border border-rose-200 bg-rose-50 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              Clear All History
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
