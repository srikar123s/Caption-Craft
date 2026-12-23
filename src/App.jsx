import { useEffect, useRef, useState } from "react";
import Header from "./components/Header.jsx";
import ProjectHero from "./components/ProjectHero.jsx";
import AudioInputCard from "./components/AudioInputCard.jsx";
import TranscriptCard from "./components/TranscriptCard.jsx";
import AnalysisCard from "./components/AnalysisCard.jsx";
import AskTranscriptCard from "./components/AskTranscriptCard.jsx";
import HistoryDrawer from "./components/HistoryDrawer.jsx";
import BenchmarkModal from "./components/BenchmarkModal.jsx";
import {
  analyzeTranscript,
  askTranscript,
  fetchHealth,
  transcribeAudioChunk,
} from "./services/api.js";
import { prepareAudioChunks } from "./utils/audioChunker.js";

const HISTORY_KEY = "cc-history-v1";
const MAX_HISTORY = 20;

function getInitialTheme() {
  if (typeof window === "undefined") return "dark";
  const saved = window.localStorage.getItem("cc-theme");
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function loadHistory() {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const audioRef = useRef(null);

  const [theme, setTheme] = useState(getInitialTheme);
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);

  const [whisperModel, setWhisperModel] = useState("whisper-large-v3-turbo");
  const [llmModel, setLlmModel] = useState("openai/gpt-oss-120b");

  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("en");
  const [audioTime, setAudioTime] = useState(0);

  const [activeId, setActiveId] = useState(null);
  const [history, setHistory] = useState(loadHistory);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [benchmarkOpen, setBenchmarkOpen] = useState(false);

  const [transcribing, setTranscribing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [transcribeError, setTranscribeError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [transcriptMeta, setTranscriptMeta] = useState(null);
  const [segments, setSegments] = useState([]);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [analysisError, setAnalysisError] = useState("");

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [lastSources, setLastSources] = useState([]);
  const [ragError, setRagError] = useState("");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    window.localStorage.setItem("cc-theme", theme);
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(history.slice(0, MAX_HISTORY))
      );
    } catch {
      // Storage full or disabled
    }
  }, [history]);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((data) => {
        if (!active) return;
        setHealth(data);
        if (data.whisper_model) setWhisperModel(data.whisper_model);
        if (data.llm_model) setLlmModel(data.llm_model);
      })
      .catch(() => {
        if (active) setHealth(null);
      })
      .finally(() => {
        if (active) setHealthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function updateActiveHistory(patch) {
    if (!activeId) return;
    setHistory((prev) =>
      prev.map((item) => (item.id === activeId ? { ...item, ...patch } : item))
    );
  }

  function handleSeekAudio(timeSec) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Number(timeSec) || 0);
    el.play().catch(() => {});
  }

  async function handleTranscribe() {
    if (!file) return;
    setTranscribeError("");
    setTranscribing(true);
    setProgress({ label: "Preparing audio...", percent: 8 });

    try {
      const chunks = await prepareAudioChunks(file, (statusText) => {
        setProgress({ label: statusText, percent: 15 });
      });

      const mergedTexts = [];
      const mergedSegments = [];
      let totalTime = 0;
      let detectedLang = language;
      let finalMode = "groq-whisper";

      for (let i = 0; i < chunks.length; i += 1) {
        const chunk = chunks[i];
        const basePct = 20 + Math.round((i / chunks.length) * 75);
        setProgress({
          label:
            chunks.length > 1
              ? `Transcribing chunk ${i + 1} / ${chunks.length}...`
              : "Transcribing...",
          percent: basePct,
        });

        const data = await transcribeAudioChunk(chunk.file, {
          language,
          whisperModel,
          llmModel,
        });

        if (data.transcript) mergedTexts.push(data.transcript.trim());
        totalTime += Number(data.processing_time_sec || 0);
        if (i === 0 && data.language) detectedLang = data.language;
        if (data.mode === "hybrid-bilstm-whisper") finalMode = data.mode;

        if (Array.isArray(data.segments)) {
          data.segments.forEach((seg) => {
            mergedSegments.push({
              start: Number((seg.start + chunk.offsetSec).toFixed(2)),
              end: Number((seg.end + chunk.offsetSec).toFixed(2)),
              text: seg.text,
            });
          });
        }
      }

      const fullTranscript = mergedTexts.join(" ").trim();
      const meta = {
        language: detectedLang,
        processing_time_sec: Number(totalTime.toFixed(2)),
        mode: finalMode,
        chunks_processed: chunks.length,
      };

      const newId = `${Date.now()}`;
      setActiveId(newId);
      setTranscript(fullTranscript);
      setTranscriptMeta(meta);
      setSegments(mergedSegments);

      setAnalysis(null);
      setAnalysisError("");
      setQuestion("");
      setChatMessages([]);
      setLastSources([]);
      setRagError("");

      setHistory((prev) => [
        {
          id: newId,
          fileName: file.name,
          createdAt: new Date().toISOString(),
          transcript: fullTranscript,
          meta,
          segments: mergedSegments,
          analysis: null,
          chatMessages: [],
        },
        ...prev.slice(0, MAX_HISTORY - 1),
      ]);
      setProgress({ label: "Done!", percent: 100 });
    } catch (err) {
      setTranscribeError(err.message || "Transcription failed.");
    } finally {
      setTranscribing(false);
      setProgress(null);
    }
  }

  async function handleAnalyze() {
    if (!transcript.trim()) {
      setAnalysisError("Generate a transcript first.");
      return;
    }
    setAnalysisError("");
    setAnalyzing(true);
    try {
      const data = await analyzeTranscript(transcript.trim(), llmModel);
      setAnalysis(data);
      updateActiveHistory({ analysis: data });
    } catch (err) {
      setAnalysisError(err.message || "AI analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleAsk() {
    const trimmedQ = question.trim();
    if (!transcript.trim()) {
      setRagError("Generate a transcript first.");
      return;
    }
    if (!trimmedQ) {
      setRagError("Please enter a question.");
      return;
    }

    setRagError("");
    setAsking(true);
    const priorHistory = chatMessages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const data = await askTranscript(
        transcript.trim(),
        trimmedQ,
        priorHistory,
        llmModel
      );
      const nextMessages = [
        ...chatMessages,
        { role: "user", content: trimmedQ },
        { role: "assistant", content: data.answer },
      ];
      setChatMessages(nextMessages);
      setLastSources(Array.isArray(data.sources) ? data.sources : []);
      setQuestion("");
      updateActiveHistory({ chatMessages: nextMessages });
    } catch (err) {
      setRagError(err.message || "Q&A request failed.");
    } finally {
      setAsking(false);
    }
  }

  function handleSelectHistory(item) {
    setActiveId(item.id);
    setTranscript(item.transcript || "");
    setTranscriptMeta(item.meta || null);
    setSegments(Array.isArray(item.segments) ? item.segments : []);
    setAnalysis(item.analysis || null);
    setAnalysisError("");
    setChatMessages(Array.isArray(item.chatMessages) ? item.chatMessages : []);
    setLastSources([]);
    setRagError("");
    setQuestion("");
  }

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-5xl px-4 py-7 sm:px-6">
        <Header
          health={health}
          healthLoading={healthLoading}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          whisperModel={whisperModel}
          llmModel={llmModel}
          onWhisperModelChange={setWhisperModel}
          onLlmModelChange={setLlmModel}
          historyCount={history.length}
          onOpenHistory={() => setHistoryOpen(true)}
          onOpenBenchmark={() => setBenchmarkOpen(true)}
        />

        <div className="mt-6 space-y-6">
          <ProjectHero
            onStartClick={() =>
              document
                .getElementById("workspace-upload")
                ?.scrollIntoView({ behavior: "smooth" })
            }
            onOpenBenchmark={() => setBenchmarkOpen(true)}
          />

          <AudioInputCard
            file={file}
            language={language}
            onLanguageChange={setLanguage}
            onFileSelect={(f) => {
              setFile(f);
              setTranscribeError("");
            }}
            onTranscribe={handleTranscribe}
            transcribing={transcribing}
            progress={progress}
            error={transcribeError}
            audioRef={audioRef}
            onAudioTimeUpdate={setAudioTime}
          />

          {transcript && (
            <>
              <TranscriptCard
                transcript={transcript}
                onTranscriptChange={(nextText) => {
                  setTranscript(nextText);
                  updateActiveHistory({ transcript: nextText });
                }}
                meta={transcriptMeta}
                segments={segments}
                currentTime={audioTime}
                onSeekAudio={handleSeekAudio}
                canSeek={Boolean(file)}
              />

              <AnalysisCard
                transcript={transcript}
                analysis={analysis}
                analyzing={analyzing}
                error={analysisError}
                onAnalyze={handleAnalyze}
              />

              <AskTranscriptCard
                question={question}
                onQuestionChange={setQuestion}
                onAsk={handleAsk}
                onClearChat={() => {
                  setChatMessages([]);
                  setLastSources([]);
                  updateActiveHistory({ chatMessages: [] });
                }}
                asking={asking}
                messages={chatMessages}
                lastSources={lastSources}
                error={ragError}
              />
            </>
          )}
        </div>

        <footer className="mt-10 border-t border-[#1a2f27]/10 pt-5 text-center text-xs text-[#5d7569] dark:border-white/8 dark:text-[#7f9a8d]">
          Caption Craft v3.1 · React + Vite + FastAPI · Obsidian Forest Edition · Deployable on Vercel Hobby
        </footer>
      </main>

      <HistoryDrawer
        open={historyOpen}
        items={history}
        onClose={() => setHistoryOpen(false)}
        onSelect={handleSelectHistory}
        onDelete={(id) =>
          setHistory((prev) => prev.filter((item) => item.id !== id))
        }
        onClearAll={() => setHistory([])}
      />

      <BenchmarkModal
        open={benchmarkOpen}
        onClose={() => setBenchmarkOpen(false)}
        currentTranscript={transcript}
      />
    </div>
  );
}
