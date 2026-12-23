export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortTime(sec) {
  const total = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatSrtTime(sec, separator = ",") {
  const total = Math.max(0, Number(sec) || 0);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = Math.floor(total % 60);
  const ms = Math.floor((total - Math.floor(total)) * 1000);
  const p2 = (n) => String(n).padStart(2, "0");
  return `${p2(hrs)}:${p2(mins)}:${p2(secs)}${separator}${String(ms).padStart(3, "0")}`;
}

export function buildSrt(segments = []) {
  return segments
    .map(
      (seg, index) =>
        `${index + 1}\n${formatSrtTime(seg.start, ",")} --> ${formatSrtTime(seg.end, ",")}\n${seg.text}\n`
    )
    .join("\n");
}

export function buildVtt(segments = []) {
  const body = segments
    .map(
      (seg) =>
        `${formatSrtTime(seg.start, ".")} --> ${formatSrtTime(seg.end, ".")}\n${seg.text}\n`
    )
    .join("\n");
  return `WEBVTT\n\n${body}`;
}

export function buildAnalysisMarkdown(analysis, transcript = "") {
  const lines = ["# Caption Craft — Transcript Intelligence Report", ""];
  lines.push(`**Quality Score:** ${analysis?.quality?.score ?? 0}/100`);
  if (analysis?.quality?.explanation) {
    lines.push(`> ${analysis.quality.explanation}`);
  }
  lines.push("", "## Summary", analysis?.summary || "_No summary available._", "");

  const pushList = (title, items) => {
    lines.push(`## ${title}`);
    if (items?.length) {
      items.forEach((item) => lines.push(`- ${item}`));
    } else {
      lines.push("_None identified._");
    }
    lines.push("");
  };

  pushList("Key Points", analysis?.key_points);
  pushList("Decisions", analysis?.decisions);

  lines.push("## Action Items");
  if (analysis?.action_items?.length) {
    analysis.action_items.forEach((item) => {
      const meta = [
        item.owner ? `Owner: ${item.owner}` : "",
        item.deadline ? `Deadline: ${item.deadline}` : "",
      ]
        .filter(Boolean)
        .join(", ");
      lines.push(`- [ ] **${item.task}**${meta ? ` (${meta})` : ""}`);
    });
  } else {
    lines.push("_None identified._");
  }
  lines.push("");

  pushList("People", analysis?.people);
  pushList("Organizations", analysis?.organizations);
  pushList("Dates & Time References", analysis?.dates);
  pushList("Important Numbers", analysis?.numbers);

  if (transcript.trim()) {
    lines.push("## Full Transcript", "", transcript.trim(), "");
  }

  return lines.join("\n");
}

export function downloadTextFile(filename, content, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
