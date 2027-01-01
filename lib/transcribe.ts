"use client";

/**
 * Open-source, private, in-browser voice transcription powered by
 * OpenAI Whisper (`Xenova/whisper-tiny.en`) via `@huggingface/transformers`.
 * Runs 100% locally in WebAssembly/WebGPU — zero API keys, zero audio sent to third parties.
 */

type TranscriberFn = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string }>;

let cachedPipelinePromise: Promise<TranscriberFn> | null = null;

export interface TranscribeProgress {
  stage: "loading" | "transcribing";
  percent?: number;
  label: string;
}

async function decodeBlobTo16kMono(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Audio decoding is not supported in this browser.");
  }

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
    return rendered.getChannelData(0);
  } finally {
    void audioCtx.close().catch(() => {});
  }
}

async function getWhisperPipeline(
  onProgress?: (p: TranscribeProgress) => void
): Promise<TranscriberFn> {
  if (!cachedPipelinePromise) {
    cachedPipelinePromise = (async () => {
      onProgress?.({
        stage: "loading",
        percent: 5,
        label: "Loading open-source Whisper model...",
      });

      const transformers = await import("@huggingface/transformers");
      // Always fetch weights from Hugging Face Hub in browser Cache API (never local /models/)
      if (transformers.env) {
        transformers.env.allowLocalModels = false;
        transformers.env.useBrowserCache = true;
      }

      const pipe = await transformers.pipeline(
        "automatic-speech-recognition",
        "Xenova/whisper-tiny.en",
        {
          dtype: "q8",
          progress_callback: (info: { status?: string; progress?: number }) => {
            if (info?.status === "progress" && typeof info.progress === "number") {
              const pct = Math.min(99, Math.max(1, Math.round(info.progress)));
              onProgress?.({
                stage: "loading",
                percent: pct,
                label: `Downloading voice model (${pct}%)...`,
              });
            }
          },
        }
      );

      return pipe as unknown as TranscriberFn;
    })();
  }

  try {
    return await cachedPipelinePromise;
  } catch (err) {
    cachedPipelinePromise = null;
    throw err;
  }
}

export async function transcribeAudioBlob(
  blob: Blob,
  onProgress?: (p: TranscribeProgress) => void
): Promise<string> {
  const transcriber = await getWhisperPipeline(onProgress);

  onProgress?.({
    stage: "transcribing",
    label: "Transcribing voice note...",
  });

  const pcm16k = await decodeBlobTo16kMono(blob);
  const output = await transcriber(pcm16k, {
    chunk_length_s: 30,
    stride_length_s: 5,
  });

  const clean = (output?.text ?? "").trim();
  if (!clean) {
    throw new Error("Could not detect clear speech in this recording.");
  }
  return clean;
}

export function speakText(text: string, onEnd?: () => void): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.98;
  utterance.pitch = 1;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
