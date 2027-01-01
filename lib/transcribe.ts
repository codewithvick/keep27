"use client";

/**
 * Private, on-device voice transcription powered by Telegram's open-source TinyASR
 * (Apache 2.0 WebAssembly engine + quantized INT4 Zipformer models from TelegramMessenger/TinyASR).
 * Runs in a dedicated Web Worker — zero API keys, zero audio sent to third-party ASR servers,
 * and ~5–10x faster than real-time on CPU once cached in the browser.
 */

const HF_MODEL_BASE =
  "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/";
const TINYASR_CACHE = "keep27-tinyasr-v1";
const DEFAULT_MODEL_FILE = "en-ru-uk.tzf";
const DEFAULT_MODEL_MB = 33.4;

export interface TranscribeProgress {
  stage: "loading" | "transcribing";
  percent?: number;
  label: string;
}

interface TinyAsrWord {
  text: string;
  join?: boolean;
  start?: number;
  end?: number;
}

let engineReadyPromise: Promise<Worker> | null = null;
let modelLoadedPromise: Promise<void> | null = null;
let reqSeq = 0;

async function gunzipIfNeeded(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const head = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buf;
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser does not support gzip decompression for TinyASR.");
  }
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

async function fetchCachedWithProgress(
  url: string,
  expectedBytes: number,
  onBytes?: (loaded: number, total: number) => void
): Promise<ArrayBuffer> {
  let cache: Cache | null = null;
  if (typeof caches !== "undefined") {
    try {
      cache = await caches.open(TINYASR_CACHE);
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        onBytes?.(expectedBytes, expectedBytes);
        return cached.arrayBuffer();
      }
    } catch {
      cache = null;
    }
  }

  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) {
    throw new Error(`Could not fetch TinyASR asset (${res.status})`);
  }

  const total = Number(res.headers.get("content-length")) || expectedBytes;
  if (!res.body || !onBytes) {
    const buf = await res.arrayBuffer();
    if (cache) {
      void cache
        .put(url, new Response(buf.slice(0), { headers: { "Content-Type": "application/octet-stream" } }))
        .catch(() => {});
    }
    return buf;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  onBytes(0, total);

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(new Uint8Array(value));
      loaded += value.byteLength;
      onBytes(loaded, total);
    }
  }

  const blob = new Blob(chunks);
  const buf = await blob.arrayBuffer();
  if (cache) {
    void cache
      .put(url, new Response(buf.slice(0), { headers: { "Content-Type": "application/octet-stream" } }))
      .catch(() => {});
  }
  return buf;
}

async function pickWasmBinary(): Promise<ArrayBuffer> {
  try {
    const relaxed = await fetch("/tinyasr/tinyasr-relaxed.wasm");
    if (relaxed.ok) {
      const buf = await relaxed.arrayBuffer();
      if (WebAssembly.validate(buf)) return buf;
    }
  } catch {
    // Fallback to standard WASM build
  }

  const plain = await fetch("/tinyasr/tinyasr.wasm");
  if (!plain.ok) {
    throw new Error("Could not load TinyASR WebAssembly engine.");
  }
  return plain.arrayBuffer();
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
    return rendered.getChannelData(0).slice();
  } finally {
    void audioCtx.close().catch(() => {});
  }
}

async function ensureTinyAsrWorker(
  onProgress?: (p: TranscribeProgress) => void
): Promise<Worker> {
  if (!engineReadyPromise) {
    engineReadyPromise = (async () => {
      onProgress?.({
        stage: "loading",
        percent: 5,
        label: "Starting TinyASR engine...",
      });

      const [wasm, vadGz, paraGz] = await Promise.all([
        pickWasmBinary(),
        fetchCachedWithProgress(`${HF_MODEL_BASE}silero_vad.onnx.gz`, 950_000),
        fetchCachedWithProgress(`${HF_MODEL_BASE}tinypar.tpar.gz`, 500_000).catch(() => null),
      ]);

      const [vad, para] = await Promise.all([
        gunzipIfNeeded(vadGz),
        paraGz ? gunzipIfNeeded(paraGz) : Promise.resolve(null),
      ]);

      const worker = new Worker("/tinyasr/worker.js");

      await new Promise<void>((resolve, reject) => {
        const onMsg = (ev: MessageEvent) => {
          if (ev.data?.type === "ready") {
            worker.removeEventListener("message", onMsg);
            resolve();
          } else if (ev.data?.type === "error") {
            worker.removeEventListener("message", onMsg);
            reject(new Error(ev.data.text || "TinyASR initialization failed"));
          }
        };
        worker.addEventListener("message", onMsg);
        const transfers: Transferable[] = [wasm, vad];
        if (para) transfers.push(para);
        worker.postMessage({ type: "init", wasm, vad, para }, transfers);
      });

      return worker;
    })();
  }

  try {
    return await engineReadyPromise;
  } catch (err) {
    engineReadyPromise = null;
    throw err;
  }
}

async function ensureModelLoaded(
  worker: Worker,
  onProgress?: (p: TranscribeProgress) => void
): Promise<void> {
  if (!modelLoadedPromise) {
    modelLoadedPromise = (async () => {
      const gz = await fetchCachedWithProgress(
        `${HF_MODEL_BASE}${DEFAULT_MODEL_FILE}.gz`,
        Math.round(DEFAULT_MODEL_MB * 1_000_000),
        (got, total) => {
          const pct = Math.min(99, Math.max(1, Math.round((got / Math.max(1, total)) * 100)));
          onProgress?.({
            stage: "loading",
            percent: pct,
            label:
              pct >= 99
                ? "Preparing TinyASR..."
                : `Caching TinyASR (first time only · ${pct}%)`,
          });
        }
      );

      onProgress?.({
        stage: "loading",
        percent: 99,
        label: "Unpacking TinyASR model...",
      });

      const buf = await gunzipIfNeeded(gz);

      await new Promise<void>((resolve, reject) => {
        const onMsg = (ev: MessageEvent) => {
          if (ev.data?.type === "loaded" && ev.data.file === DEFAULT_MODEL_FILE) {
            worker.removeEventListener("message", onMsg);
            resolve();
          } else if (ev.data?.type === "error") {
            worker.removeEventListener("message", onMsg);
            reject(new Error(ev.data.text || "Failed to load TinyASR model"));
          }
        };
        worker.addEventListener("message", onMsg);
        worker.postMessage(
          { type: "model", file: DEFAULT_MODEL_FILE, buf },
          [buf]
        );
      });
    })();
  }

  try {
    await modelLoadedPromise;
  } catch (err) {
    modelLoadedPromise = null;
    throw err;
  }
}

function joinTinyAsrWords(words: TinyAsrWord[]): string {
  let out = "";
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w?.text) continue;
    if (w.text === "\n" || w.text === "\n\n") {
      out += w.text;
      continue;
    }
    const needsSpace = out.length > 0 && !out.endsWith("\n") && !w.join;
    out += (needsSpace ? " " : "") + w.text;
  }
  return out.trim();
}

export async function transcribeAudioBlob(
  blob: Blob,
  onProgress?: (p: TranscribeProgress) => void
): Promise<string> {
  const worker = await ensureTinyAsrWorker(onProgress);
  await ensureModelLoaded(worker, onProgress);

  onProgress?.({
    stage: "transcribing",
    percent: 0,
    label: "Transcribing with TinyASR...",
  });

  const pcm16k = await decodeBlobTo16kMono(blob);
  const id = ++reqSeq;

  const words = await new Promise<TinyAsrWord[]>((resolve, reject) => {
    const onMsg = (ev: MessageEvent) => {
      const m = ev.data;
      if (m?.id !== id) return;
      if (m.type === "progress") {
        const pct = Math.min(99, Math.max(1, Math.round((m.done || 0) * 100)));
        onProgress?.({
          stage: "transcribing",
          percent: pct,
          label: `Transcribing (${pct}%)...`,
        });
      } else if (m.type === "done") {
        worker.removeEventListener("message", onMsg);
        resolve(Array.isArray(m.words) ? (m.words as TinyAsrWord[]) : []);
      } else if (m.type === "error") {
        worker.removeEventListener("message", onMsg);
        reject(new Error(m.text || "TinyASR transcription failed"));
      }
    };

    worker.addEventListener("message", onMsg);
    worker.postMessage(
      {
        type: "file",
        id,
        file: DEFAULT_MODEL_FILE,
        lang: "en",
        x: pcm16k,
      },
      [pcm16k.buffer]
    );
  });

  const text = joinTinyAsrWords(words);
  if (!text) {
    throw new Error("Could not detect clear speech in this recording.");
  }
  return text;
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
