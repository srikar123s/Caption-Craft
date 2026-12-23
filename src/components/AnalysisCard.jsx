import { AlertCircle, Download, Loader2, Sparkles } from "lucide-react";
import { buildAnalysisMarkdown, downloadTextFile } from "../utils/formatters";

function ListBlock({ title, items, emptyText }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/70">
      <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
        {title}
      </h3>
      {items?.length > 0 ? (
        <ul className="list-disc space-y-1 pl-4 text-sm text-slate-700 dark:text-slate-300">
          {items.map((item, idx) => (
            <li key={`${title}-${idx}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-400 dark:text-slate-500">{emptyText}</p>
      )}
    </div>
  );
}

export default function AnalysisCard({
  transcript,
  analysis,
  analyzing,
  error,
  onAnalyze,
}) {
  const score = Math.max(0, Math.min(100, Number(analysis?.quality?.score ?? 0)));
  const entityCount =
    (analysis?.people?.length || 0) + (analysis?.organizations?.length || 0);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            3. AI Transcript Intelligence
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Extract structured summary, decisions, action items, and entities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {analysis && (
            <>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    "caption_craft_report.md",
                    buildAnalysisMarkdown(analysis, transcript),
                    "text/markdown;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                .md
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    "caption_craft_report.json",
                    JSON.stringify(analysis, null, 2),
                    "application/json;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                .json
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onAnalyze}
            disabled={analyzing}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {analyzing ? "Analyzing..." : "Analyze Transcript"}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {analyzing && !analysis && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
            />
          ))}
        </div>
      )}

      {analysis && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Quality Score
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {score}/100
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Key Points
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {analysis.key_points?.length || 0}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Action Items
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {analysis.action_items?.length || 0}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Entities
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {entityCount}
              </p>
            </div>
          </div>

          <div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-500 dark:bg-blue-500"
                style={{ width: `${score}%` }}
              />
            </div>
            {analysis.quality?.explanation && (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                {analysis.quality.explanation}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <h3 className="mb-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              Summary
            </h3>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {analysis.summary || "No summary available."}
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <ListBlock
              title="Key Points"
              items={analysis.key_points}
              emptyText="No key points identified."
            />
            <ListBlock
              title="Decisions"
              items={analysis.decisions}
              emptyText="No explicit decisions identified."
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
              Action Items
            </h3>
            {analysis.action_items?.length > 0 ? (
              <div className="space-y-2">
                {analysis.action_items.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {item.task}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {[
                        item.owner ? `Owner: ${item.owner}` : "",
                        item.deadline ? `Deadline: ${item.deadline}` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Owner/deadline not specified"}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400 dark:text-slate-500">
                No specific action items identified.
              </p>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <ListBlock
              title="People"
              items={analysis.people}
              emptyText="No people identified."
            />
            <ListBlock
              title="Organizations"
              items={analysis.organizations}
              emptyText="No organizations identified."
            />
            <ListBlock
              title="Dates & Time References"
              items={analysis.dates}
              emptyText="No dates or deadlines identified."
            />
            <ListBlock
              title="Important Numbers"
              items={analysis.numbers}
              emptyText="No important numbers identified."
            />
          </div>
        </div>
      )}
    </section>
  );
}
