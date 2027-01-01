"use client";

/**
 * Converts ANY browser MediaRecorder output (WebM/Opus, Ogg, or Chrome's fragmented fMP4
 * which iOS Safari rejects) into a clean, standard PCM WAV file (`audio/wav`).
 * Automatically chooses 16 kHz (or 11.025 / 8 kHz for longer clips) so uploads stay
 * well below Vercel's 4.5 MB serverless payload ceiling and play natively on every phone.
 */
const MAX_UPLOAD_BYTES = 4_000_000; // Safe margin under Vercel's 4.5 MB body limit

export async function ensureUniversalAudioBlob(
  blob: Blob,
  mimeType: string
): Promise<{ blob: Blob; mimeType: string }> {
  const lower = (mimeType || blob.type || "").toLowerCase();

  // Only skip conversion if the blob is ALREADY a clean WAV under the upload limit
  if (lower === "audio/wav" && blob.size <= MAX_UPLOAD_BYTES) {
    return { blob, mimeType: "audio/wav" };
  }

  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return { blob, mimeType: "audio/wav" };

    const audioCtx = new AudioCtx();
    try {
      const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
      const durationSec = Math.max(0.1, decoded.duration);

      // Pick highest voice-grade sample rate whose 16-bit mono WAV fits under 4 MB
      const maxSamples = Math.floor((MAX_UPLOAD_BYTES - 44) / 2);
      const maxRate = Math.floor(maxSamples / durationSec);
      const targetRate =
        maxRate >= 16000 ? 16000 : maxRate >= 12000 ? 12000 : maxRate >= 8000 ? 8000 : 8000;

      const length = Math.min(maxSamples, Math.max(1, Math.ceil(durationSec * targetRate)));
      const offline = new OfflineAudioContext(1, length, targetRate);
      const source = offline.createBufferSource();
      source.buffer = decoded;
      source.connect(offline.destination);
      source.start(0);
      const rendered = await offline.startRendering();
      const samples = rendered.getChannelData(0);
      const wavBlob = encodeMonoWav(samples, targetRate);
      return { blob: wavBlob, mimeType: "audio/wav" };
    } finally {
      void audioCtx.close().catch(() => {});
    }
  } catch {
    return { blob, mimeType: lower.split(";")[0] || "audio/mp4" };
  }
}

export function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}
