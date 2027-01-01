"use client";

/**
 * Encodes any browser-recorded audio Blob into universal 16 kHz mono 16-bit WAV
 * when the source MIME isn't MP4/AAC, guaranteeing playback across iPhone Safari,
 * Android Chrome, macOS, and Windows AND zero-resample input for TinyASR.
 */
export async function ensureUniversalAudioBlob(
  blob: Blob,
  mimeType: string
): Promise<{ blob: Blob; mimeType: string }> {
  const lower = (mimeType || blob.type || "").toLowerCase();
  if (lower.includes("mp4") || lower.includes("m4a") || lower.includes("mpeg") || lower.includes("wav")) {
    return { blob, mimeType: lower || "audio/mp4" };
  }

  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return { blob, mimeType };

    const audioCtx = new AudioCtx();
    try {
      const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
      const targetRate = 16000;
      const length = Math.max(1, Math.ceil(decoded.duration * targetRate));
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
    return { blob, mimeType };
  }
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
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
