/**
 * Client-side audio compression & chunking for Vercel's 4.5 MB serverless limit.
 *
 * Files <= DIRECT_UPLOAD_BYTES upload directly as-is for instant speed.
 * Larger files (up to 50 MB) are decoded in the browser via Web Audio API,
 * downmixed to mono 16 kHz 16-bit PCM WAV, and split into 90-second windows
 * (~2.88 MB each, comfortably under Vercel's 4.5 MB request body limit).
 */

export const DIRECT_UPLOAD_BYTES = 4.0 * 1024 * 1024;
const TARGET_SAMPLE_RATE = 16000;
const CHUNK_SECONDS = 90;

function writeAscii(view, offset, text) {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

function encodeMonoWav(samples, sampleRate) {
  const numSamples = samples.length;
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

function mixToMono(audioBuffer) {
  const length = audioBuffer.length;
  const channels = audioBuffer.numberOfChannels;
  const mono = new Float32Array(length);

  for (let ch = 0; ch < channels; ch += 1) {
    const data = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      mono[i] += data[i] / channels;
    }
  }
  return mono;
}

function resampleLinear(samples, sourceRate, targetRate) {
  if (sourceRate === targetRate) return samples;
  const ratio = sourceRate / targetRate;
  const outLength = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLength);

  for (let i = 0; i < outLength; i += 1) {
    const srcPos = i * ratio;
    const left = Math.floor(srcPos);
    const right = Math.min(samples.length - 1, left + 1);
    const frac = srcPos - left;
    out[i] = samples[left] * (1 - frac) + samples[right] * frac;
  }
  return out;
}

/**
 * Prepare a file for upload to /api/transcribe.
 * Returns an array of `{ file, offsetSec, durationSec }`.
 */
export async function prepareAudioChunks(file, onStatus) {
  if (file.size <= DIRECT_UPLOAD_BYTES) {
    return [{ file, offsetSec: 0, durationSec: null }];
  }

  onStatus?.("Decoding audio in browser for chunked upload...");

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    throw new Error(
      "Your browser does not support Web Audio decoding for files larger than 4 MB."
    );
  }

  const audioCtx = new AudioCtx();
  try {
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);

    onStatus?.("Resampling to 16 kHz mono WAV...");
    const mono = mixToMono(decoded);
    const resampled = resampleLinear(mono, decoded.sampleRate, TARGET_SAMPLE_RATE);

    const chunkSamples = CHUNK_SECONDS * TARGET_SAMPLE_RATE;
    const chunks = [];
    const baseName = file.name.replace(/\.[^.]+$/, "") || "audio";

    for (let start = 0; start < resampled.length; start += chunkSamples) {
      const slice = resampled.subarray(start, Math.min(resampled.length, start + chunkSamples));
      const wavBlob = encodeMonoWav(slice, TARGET_SAMPLE_RATE);
      const chunkIndex = chunks.length + 1;
      chunks.push({
        file: new File([wavBlob], `${baseName}-part${chunkIndex}.wav`, {
          type: "audio/wav",
        }),
        offsetSec: start / TARGET_SAMPLE_RATE,
        durationSec: slice.length / TARGET_SAMPLE_RATE,
      });
    }

    return chunks;
  } finally {
    await audioCtx.close().catch(() => {});
  }
}
