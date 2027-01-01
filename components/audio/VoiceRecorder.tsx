"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { motion } from "motion/react";
import { AlertCircle, Check, Mic, Pause, Play, RotateCcw, Square } from "lucide-react";
import { SpringButton } from "@/components/ui/SpringButton";
import { ensureUniversalAudioBlob } from "@/lib/audioFormat";
import {
  claimAudioPlayback,
  pauseAllAudioPlayback,
  releaseAudioPlayback,
} from "@/lib/audioPlayback";
import {
  MAX_DAILY_VOICE_NOTES,
  MAX_VOICE_DURATION_SEC,
  PRO_DAILY_VOICE_NOTES,
  PRO_VOICE_DURATION_SEC,
  formatDuration,
} from "@/lib/utils";

interface VoiceRecorderProps {
  dateKey: string;
  usedForDate?: number;
  maxPerDay?: number;
  isPro?: boolean;
  onSave: (payload: {
    dateKey: string;
    title: string;
    durationSec: number;
    mimeType: string;
    blob: Blob;
    transcript?: string;
    waveform: number[];
  }) => Promise<void>;
  onCancel?: () => void;
  onOpenUpgrade?: () => void;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/mp4";
  const candidates = [
    "audio/mp4;codecs=mp4a.40.2",
    "audio/mp4",
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
}

function downsampleWaveform(samples: number[], bars: number = 32): number[] {
  if (samples.length === 0) {
    return Array.from({ length: bars }, (_, i) => 0.18 + ((i * 7) % 5) * 0.08);
  }
  const result: number[] = [];
  const step = samples.length / bars;
  for (let i = 0; i < bars; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    let maxVal = 0.12;
    for (let j = start; j < end && j < samples.length; j++) {
      if (samples[j] > maxVal) maxVal = samples[j];
    }
    result.push(Number(Math.min(1, Math.max(0.12, maxVal)).toFixed(2)));
  }
  return result;
}

/**
 * Clean audio-only voice recorder (zero background live transcription while talking;
 * transcription only runs on demand when the user taps A→ on a saved clip).
 */
export function VoiceRecorder({
  dateKey,
  usedForDate = 0,
  maxPerDay,
  isPro = false,
  onSave,
  onCancel,
  onOpenUpgrade,
}: VoiceRecorderProps) {
  const effectiveMaxPerDay = maxPerDay ?? (isPro ? PRO_DAILY_VOICE_NOTES : MAX_DAILY_VOICE_NOTES);
  const effectiveMaxDurationSec = isPro ? PRO_VOICE_DURATION_SEC : MAX_VOICE_DURATION_SEC;
  const remainingToday = Math.max(0, effectiveMaxPerDay - usedForDate);
  const limitReached = remainingToday <= 0;

  const [phase, setPhase] = useState<"idle" | "recording" | "paused" | "review">("idle");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveBars, setLiveBars] = useState<number[]>(() => Array(28).fill(0.14));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMime, setRecordedMime] = useState("audio/webm");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const recordedLevelsRef = useRef<number[]>([]);
  const previewId = useId();
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const elapsedRef = useRef(0);

  const cleanupHardware = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupHardware();
      releaseAudioPlayback(previewId);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [cleanupHardware, previewId, previewUrl]);

  const startVisualizerLoop = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteTimeDomainData(data);
      let sumSq = 0;
      for (let i = 0; i < data.length; i++) {
        const centered = (data[i] - 128) / 128;
        sumSq += centered * centered;
      }
      const rms = Math.sqrt(sumSq / data.length);
      const level = Math.min(1, Math.max(0.12, rms * 3.8));
      recordedLevelsRef.current.push(level);

      setLiveBars((prev) => [...prev.slice(1), level]);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const startRecording = async () => {
    if (limitReached) return;
    pauseAllAudioPlayback();
    setErrorMsg(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Audio recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mime = pickSupportedMimeType();
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recordedLevelsRef.current = [];
      elapsedRef.current = 0;
      setElapsedSec(0);
      setRecordedMime(recorder.mimeType || mime || "audio/webm");

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const finalType = recorder.mimeType || mime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalType });
        setRecordedBlob(blob);
        setRecordedMime(finalType);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        setPhase("review");
        cleanupHardware();
      };

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        startVisualizerLoop();
      }

      mediaRecorderRef.current = recorder;
      recorder.start(200);
      setPhase("recording");

      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= effectiveMaxDurationSec) {
          const activeRec = mediaRecorderRef.current;
          if (activeRec && activeRec.state !== "inactive") {
            activeRec.stop();
          }
        }
      }, 1000);
    } catch {
      cleanupHardware();
      setErrorMsg(
        "Microphone access was blocked or unavailable. Check browser permissions and try again."
      );
    }
  };

  const pauseOrResume = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (phase === "recording" && rec.state === "recording") {
      rec.pause();
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setPhase("paused");
    } else if (phase === "paused" && rec.state === "paused") {
      rec.resume();
      startVisualizerLoop();
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= effectiveMaxDurationSec) {
          const activeRec = mediaRecorderRef.current;
          if (activeRec && activeRec.state !== "inactive") {
            activeRec.stop();
          }
        }
      }, 1000);
      setPhase("recording");
    }
  };

  const stopRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
  };

  const resetRecording = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    setPreviewPlaying(false);
    setRecordedBlob(null);
    setElapsedSec(0);
    elapsedRef.current = 0;
    setLiveBars(Array(28).fill(0.14));
    setTitle("");
    setErrorMsg(null);
    setPhase("idle");
  };

  const togglePreviewPlay = () => {
    const audio = previewAudioRef.current;
    if (!audio) return;
    if (previewPlaying) {
      audio.pause();
      setPreviewPlaying(false);
      releaseAudioPlayback(previewId);
    } else {
      claimAudioPlayback(previewId, () => {
        if (previewAudioRef.current && !previewAudioRef.current.paused) {
          previewAudioRef.current.pause();
        }
        setPreviewPlaying(false);
      });
      void audio
        .play()
        .then(() => setPreviewPlaying(true))
        .catch(() => releaseAudioPlayback(previewId));
    }
  };

  const handleSave = async () => {
    if (!recordedBlob) return;
    setSaving(true);
    try {
      const nowLabel = new Date().toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      });
      const prepared = await ensureUniversalAudioBlob(recordedBlob, recordedMime);
      await onSave({
        dateKey,
        title: title.trim() || `Voice note · ${nowLabel}`,
        durationSec: Math.max(1, elapsedSec),
        mimeType: prepared.mimeType,
        blob: prepared.blob,
        waveform: downsampleWaveform(recordedLevelsRef.current, 32),
      });
      resetRecording();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200/80 bg-red-50/60 p-3 text-[12.5px] leading-relaxed text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Title field right at the top — always visible without scrolling */}
      <div>
        <label
          htmlFor="voice-title"
          className="mb-1.5 block text-[12px] font-medium text-neutral-500"
        >
          Voice note title <span className="text-neutral-400">(optional)</span>
        </label>
        <input
          id="voice-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Evening walk thoughts"
          className="h-10 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[13.5px] text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
        />
      </div>

      <div className="flex flex-col items-center rounded-2xl border border-neutral-200/70 bg-[#FAFAFA] px-4 py-4">
        <div className="mb-2 flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full transition-colors ${
              phase === "recording"
                ? "animate-pulse bg-red-600"
                : phase === "paused"
                ? "bg-neutral-400"
                : phase === "review"
                ? "bg-[#111111]"
                : "bg-neutral-300"
            }`}
          />
          <span className="text-[11.5px] font-medium uppercase tracking-[0.07em] text-neutral-500">
            {phase === "idle" && "Ready to record"}
            {phase === "recording" && "Recording"}
            {phase === "paused" && "Paused"}
            {phase === "review" && "Recorded clip"}
          </span>
        </div>

        <p className="text-[30px] font-semibold tracking-[-0.03em] tabular-nums text-[#111111]">
          {formatDuration(elapsedSec)}
        </p>
        <p className="mt-1 text-center text-[11.5px] tabular-nums text-neutral-400">
          {limitReached && phase === "idle"
            ? `${effectiveMaxPerDay}/${effectiveMaxPerDay} free voice notes used today`
            : isPro
            ? `keep27 Pro · Unlimited voice notes · max ${formatDuration(effectiveMaxDurationSec)}`
            : `${remainingToday} of ${effectiveMaxPerDay} free voice notes left today · max ${formatDuration(effectiveMaxDurationSec)}`}
        </p>
        {limitReached && !isPro && onOpenUpgrade && phase === "idle" && (
          <SpringButton
            variant="secondary"
            size="xs"
            onClick={onOpenUpgrade}
            className="mt-2.5"
          >
            Upgrade to keep27 Pro
          </SpringButton>
        )}

        <div
          aria-hidden="true"
          className="mt-3.5 flex h-10 w-full items-center justify-center gap-[3px]"
        >
          {liveBars.map((level, idx) => (
            <motion.span
              key={idx}
              animate={{
                height: `${Math.round(Math.max(14, level * 100))}%`,
                opacity: phase === "idle" ? 0.35 : 0.9,
              }}
              transition={{ duration: 0.09, ease: "easeOut" }}
              className="w-[3px] rounded-full bg-[#111111]"
            />
          ))}
        </div>

        <div className="mt-4 flex items-center gap-3">
          {phase === "idle" && (
            <motion.button
              type="button"
              disabled={limitReached}
              whileTap={limitReached ? undefined : { scale: 0.94 }}
              onClick={startRecording}
              className="inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-[#111111] px-6 text-[13.5px] font-medium text-[#FAFAFA] shadow-[0_6px_18px_rgba(17,17,17,0.16)] transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Mic className="h-4 w-4" strokeWidth={1.6} />
              {limitReached ? "Daily limit reached" : "Start recording"}
            </motion.button>
          )}

          {(phase === "recording" || phase === "paused") && (
            <>
              <SpringButton variant="secondary" size="md" onClick={pauseOrResume} className="rounded-full">
                {phase === "recording" ? (
                  <>
                    <Pause className="h-4 w-4" strokeWidth={1.6} />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" strokeWidth={1.6} />
                    Resume
                  </>
                )}
              </SpringButton>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={stopRecording}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#111111] px-5 text-[13.5px] font-medium text-[#FAFAFA] hover:bg-neutral-800"
              >
                <Square className="h-3.5 w-3.5 fill-current" strokeWidth={1.5} />
                Stop
              </motion.button>
            </>
          )}

          {phase === "review" && previewUrl && (
            <>
              <audio
                ref={previewAudioRef}
                src={previewUrl}
                playsInline
                onPause={() => {
                  setPreviewPlaying(false);
                  releaseAudioPlayback(previewId);
                }}
                onEnded={() => {
                  setPreviewPlaying(false);
                  releaseAudioPlayback(previewId);
                }}
                className="hidden"
              />
              <SpringButton
                variant="secondary"
                size="md"
                onClick={togglePreviewPlay}
                className="rounded-full"
              >
                {previewPlaying ? (
                  <>
                    <Pause className="h-4 w-4" strokeWidth={1.6} />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" strokeWidth={1.6} />
                    Listen back
                  </>
                )}
              </SpringButton>
              <SpringButton
                variant="ghost"
                size="md"
                onClick={resetRecording}
                className="rounded-full"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
                Retake
              </SpringButton>
            </>
          )}
        </div>
      </div>

      {phase === "review" && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <p className="text-[11.5px] text-neutral-400">
            Tap <span className="font-semibold text-[#111111]">A→</span> later to transcribe.
          </p>
          <div className="flex items-center gap-2">
            {onCancel && (
              <SpringButton variant="secondary" size="sm" onClick={onCancel}>
                Cancel
              </SpringButton>
            )}
            <SpringButton
              size="sm"
              onClick={handleSave}
              disabled={saving || !recordedBlob}
              statusKey={saving ? "saving" : "save"}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
              {saving ? "Saving..." : "Save voice note"}
            </SpringButton>
          </div>
        </div>
      )}
    </div>
  );
}
