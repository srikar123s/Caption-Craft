async function parseError(response) {
  try {
    const data = await response.json();
    return data.detail || data.error || `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

export async function fetchHealth() {
  const res = await fetch("/api/health");
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function transcribeAudioChunk(
  file,
  { language = "en", whisperModel, llmModel } = {}
) {
  const formData = new FormData();
  formData.append("audio", file, file.name);
  formData.append("language", language);
  if (whisperModel) formData.append("whisper_model", whisperModel);
  if (llmModel) formData.append("llm_model", llmModel);

  const res = await fetch("/api/transcribe", {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function analyzeTranscript(transcript, llmModel) {
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript, llm_model: llmModel }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function askTranscript(transcript, question, history = [], llmModel) {
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transcript,
      question,
      history,
      llm_model: llmModel,
    }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}
