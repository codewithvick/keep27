/* Telegram TinyASR WebAssembly Worker (Apache 2.0) */
let MEM = null;
let x = null;
let vad = null;
let para = null;
const models = {};
const BEAM = 1;

const mem = () => new Uint8Array(MEM.buffer);

function readCStr(ptr) {
  if (!ptr) return null;
  const m = mem();
  let end = ptr;
  while (m[end]) end++;
  return new TextDecoder().decode(m.slice(ptr, end));
}

function putBytes(bytes) {
  const ptr = x.tinyasr_alloc(bytes.length);
  mem().set(bytes, ptr);
  return [ptr, bytes.length];
}

function putCStr(str) {
  return putBytes(new TextEncoder().encode(str + "\0"));
}

function freeBuf([ptr, len]) {
  x.tinyasr_dealloc(ptr, len);
}

function withPcm(samples, fn) {
  const ptr = x.tinyasr_alloc(samples.length * 4);
  new Float32Array(MEM.buffer, ptr, samples.length).set(samples);
  try {
    return fn(ptr);
  } finally {
    x.tinyasr_dealloc(ptr, samples.length * 4);
  }
}

function loadModel(file, buf) {
  if (models[file]) return;
  const a = putBytes(new Uint8Array(buf));
  const v = putBytes(vad);
  const errPtr = x.tinyasr_alloc(256);
  const handle = x.tinyasr_load(a[0], a[1], v[0], v[1], errPtr, 256);
  freeBuf(a);
  freeBuf(v);
  const errMsg = readCStr(errPtr);
  x.tinyasr_dealloc(errPtr, 256);
  if (!handle) {
    throw new Error(errMsg || `Could not load TinyASR model (${file})`);
  }
  if (para) {
    const pb = putBytes(para);
    const pe = x.tinyasr_alloc(256);
    x.tinyasr_set_para(handle, pb[0], pb[1], pe, 256);
    freeBuf(pb);
    x.tinyasr_dealloc(pe, 256);
  }
  models[file] = handle;
}

function createFileRecognizer(modelHandle, lang) {
  const l = putCStr(lang || "en");
  const errPtr = x.tinyasr_alloc(512);
  mem()[errPtr] = 0;
  const handle = x.tinyasr_file_new(modelHandle, l[0], BEAM, errPtr, 512);
  const errMsg = readCStr(errPtr);
  freeBuf(l);
  x.tinyasr_dealloc(errPtr, 512);
  if (!handle) {
    throw new Error(errMsg || "Could not start TinyASR transcription");
  }
  return handle;
}

self.onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      vad = new Uint8Array(m.vad);
      para = m.para ? new Uint8Array(m.para) : null;
      const now = () => performance.now() / 1000;
      const mod = new WebAssembly.Module(m.wasm);
      const instance = new WebAssembly.Instance(mod, { env: { now } });
      x = instance.exports;
      MEM = x.memory;
      self.postMessage({ type: "ready" });
    } else if (m.type === "model") {
      loadModel(m.file, m.buf);
      self.postMessage({ type: "loaded", file: m.file });
    } else if (m.type === "file") {
      const modelHandle = models[m.file];
      if (!modelHandle) {
        throw new Error(`TinyASR model not loaded: ${m.file}`);
      }
      const samples = m.x;
      const totalSec = samples.length / 16000;
      const rec = createFileRecognizer(modelHandle, m.lang || "en");
      const allWords = [];

      const drain = () => {
        for (let resPtr; (resPtr = x.tinyasr_file_next(rec)); ) {
          const chunkWords = JSON.parse(readCStr(resPtr) || "[]");
          if (Array.isArray(chunkWords) && chunkWords.length > 0) {
            allWords.push(...chunkWords);
          }
          const doneRatio =
            totalSec > 0 ? Math.min(1, x.tinyasr_file_position(rec) / totalSec) : 1;
          self.postMessage({ type: "progress", id: m.id, done: doneRatio });
        }
      };

      for (let off = 0; off < samples.length; off += 80000) {
        const chunk = samples.subarray(off, Math.min(off + 80000, samples.length));
        withPcm(chunk, (ptr) => x.tinyasr_file_push(rec, ptr, chunk.length));
        drain();
      }

      x.tinyasr_file_finish(rec);
      drain();
      x.tinyasr_file_free(rec);

      self.postMessage({ type: "done", id: m.id, words: allWords });
    }
  } catch (err) {
    self.postMessage({
      type: "error",
      id: m.id,
      text: err instanceof Error ? err.message : String(err),
    });
  }
};
