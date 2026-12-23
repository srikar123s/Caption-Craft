import {
  ArrowDown,
  Cpu,
  Layers,
  MessageSquareText,
  Sparkles,
} from "lucide-react";

const PILLARS = [
  {
    icon: Layers,
    eyebrow: "50 MB Upload Ready",
    title: "Browser-Side Smart Chunking",
    description:
      "Files over 4 MB are decoded locally via Web Audio API, resampled to 16 kHz mono WAV, and split into 90s windows to bypass Vercel's serverless cap seamlessly.",
    accent: "text-[#a9630c] bg-[#e5a93c]/15 dark:text-[#f0bc5e] dark:bg-[#e5a93c]/15",
  },
  {
    icon: Cpu,
    eyebrow: "Dual-Model ASR",
    title: "Hybrid Speech Recognition",
    description:
      "Transcribes via Groq Whisper v3 Turbo/Large with timestamped segments. Optionally fuses a custom 2.43M-param BiLSTM recognizer when CUSTOM_ASR_URL is set.",
    accent: "text-[#166b4c] bg-[#2fb886]/15 dark:text-[#5fd3a7] dark:bg-[#2fb886]/15",
  },
  {
    icon: Sparkles,
    eyebrow: "Structured Output",
    title: "Transcript Intelligence",
    description:
      "Turns raw speech into a summary, decisions, action items (owner & deadline), entities, numbers, clarity score, and downloadable .md / .json reports.",
    accent: "text-[#a9630c] bg-[#e5a93c]/15 dark:text-[#f0bc5e] dark:bg-[#e5a93c]/15",
  },
  {
    icon: MessageSquareText,
    eyebrow: "Zero Vector-DB Bloat",
    title: "Grounded BM25 Q&A",
    description:
      "Multi-turn follow-up chat powered by pure-Python BM25 retrieval over overlapping chunks with clickable [Chunk N] citation pills.",
    accent: "text-[#166b4c] bg-[#2fb886]/15 dark:text-[#5fd3a7] dark:bg-[#2fb886]/15",
  },
];

export default function ProjectHero({ onStartClick, onOpenBenchmark }) {
  return (
    <section className="space-y-5">
      {/* Editorial Hero */}
      <div className="cc-card relative overflow-hidden p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#e5a93c]/15 blur-3xl dark:bg-[#e5a93c]/12"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-[#2fb886]/15 blur-3xl dark:bg-[#2fb886]/10"
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#a9630c]/25 bg-[#e5a93c]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8d5106] dark:border-[#e5a93c]/30 dark:bg-[#e5a93c]/12 dark:text-[#f0bc5e]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#e5a93c]" />
              English &amp; Accented Speech Studio
            </span>

            <h2 className="mt-4 text-3xl font-bold leading-[1.12] tracking-tight text-[#12241d] sm:text-4xl dark:text-[#f4f1ea]">
              Turn long audio recordings into{" "}
              <span className="text-[#a9630c] dark:text-[#e5a93c]">
                verified transcripts
              </span>{" "}
              and actionable answers.
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-[#465b51] sm:text-base dark:text-[#a8beb3]">
              Caption Craft is an English speech-to-text workspace built with
              React, Vite, and FastAPI. Upload up to 50 MB or record directly
              from your mic, export synced subtitles (.srt / .vtt), extract
              structured meeting notes, and interrogate transcripts with
              grounded citations.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onStartClick}
              className="cc-btn-primary"
            >
              Start Transcribing
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenBenchmark}
              className="cc-btn-secondary py-2.5 text-sm"
            >
              View Specs &amp; WER Tool
            </button>
          </div>
        </div>
      </div>

      {/* 4 Project Overview Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <article
              key={pillar.title}
              className="cc-card group flex flex-col p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#a9630c]/35 dark:hover:border-[#e5a93c]/35"
            >
              <div className="mb-3 flex items-center justify-between">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${pillar.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#587065] dark:text-[#86a295]">
                  {pillar.eyebrow}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-[#12241d] dark:text-[#f4f1ea]">
                {pillar.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4f655b] dark:text-[#9fb6ab]">
                {pillar.description}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
