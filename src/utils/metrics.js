/**
 * Real Levenshtein-based Word Error Rate (WER) and Character Error Rate (CER)
 * calculator for evaluating ASR transcripts against a reference transcript.
 */

function normalizeForScoring(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function computeErrorRates(reference, hypothesis) {
  const refNorm = normalizeForScoring(reference);
  const hypNorm = normalizeForScoring(hypothesis);

  const refWords = refNorm ? refNorm.split(" ") : [];
  const hypWords = hypNorm ? hypNorm.split(" ") : [];
  const refChars = refNorm.replace(/\s+/g, "").split("");
  const hypChars = hypNorm.replace(/\s+/g, "").split("");

  const wordDist = editDistance(refWords, hypWords);
  const charDist = editDistance(refChars, hypChars);

  const wer = refWords.length ? (wordDist / refWords.length) * 100 : 0;
  const cer = refChars.length ? (charDist / refChars.length) * 100 : 0;

  return {
    wer: Number(wer.toFixed(2)),
    cer: Number(cer.toFixed(2)),
    wordEdits: wordDist,
    refWordCount: refWords.length,
    charEdits: charDist,
    refCharCount: refChars.length,
  };
}
