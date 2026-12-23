import { useEffect, useState } from "react";
import Header from "./components/Header.jsx";
import AudioInputCard from "./components/AudioInputCard.jsx";
import TranscriptCard from "./components/TranscriptCard.jsx";
import AnalysisCard from "./components/AnalysisCard.jsx";
import AskTranscriptCard from "./components/AskTranscriptCard.jsx";
import {
  analyzeTranscript,
  askTranscript,
  fetchHealth,
  transcribeAudio,
} from "./services/api.js";

function getInitialTheme() {
  if (typeof window === "undefined") return "dark";
  const saved = window.localStorage.getItem("cc-theme");
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);

  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState("en");

  const [transcribing, setTranscribing] = useState(false);
  const [transcribeError, setTranscribeError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [transcriptMeta, setTranscriptMeta] = useState(null);
  const [segments, setSegments] = useState([]);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [analysisError, setAnalysisError] = useState("");

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [ragResult, setRagResult] = useState(null);
  const [ragError, setRagError] = useState("");

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    window.localStorage.setItem("cc-theme", theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    fetchHealth()
      .then((data) => {
        if (active) setHealth(data);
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

  async function handleTranscribe() {
    if (!file) return;
    setTranscribeError("");
    setTranscribing(true);

    try {
      const data = await transcribeAudio(file, language);
      setTranscript(data.transcript || "");
      setTranscriptMeta({
        language: data.language,
        processing_time_sec: data.processing_time_sec,
        mode: data.mode,
      });
      setSegments(Array.isArray(data.segments) ? data.segments : []);

      // Clear stale analysis and Q&A from previous audio
      setAnalysis(null);
      setAnalysisError("");
      setQuestion("");
      setRagResult(null);
      setRagError("");
    } catch (err) {
      setTranscribeError(err.message || "Transcription failed.");
    } finally {
      setTranscribing(false);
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
      const data = await analyzeTranscript(transcript.trim());
      setAnalysis(data);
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
    try {
      const data = await askTranscript(transcript.trim(), trimmedQ);
      setRagResult(data);
    } catch (err) {
      setRagError(err.message || "Q&A request failed.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Header
          health={health}
          healthLoading={healthLoading}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        />

        <div className="mt-6 space-y-5">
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
            error={transcribeError}
          />

          {transcript && (
            <>
              <TranscriptCard
                transcript={transcript}
                onTranscriptChange={setTranscript}
                meta={transcriptMeta}
                segments={segments}
              />

              <AnalysisCard
                analysis={analysis}
                analyzing={analyzing}
                error={analysisError}
                onAnalyze={handleAnalyze}
              />

              <AskTranscriptCard
                question={question}
                onQuestionChange={setQuestion}
                onAsk={handleAsk}
                asking={asking}
                result={ragResult}
                error={ragError}
              />
            </>
          )}
        </div>

        <footer className="mt-8 text-center text-xs text-slate-400 dark:text-slate-500">
          Caption Craft · React + Vite + FastAPI · Deployable on Vercel Hobby
        </footer>
      </main>
    </div>
  );
}
