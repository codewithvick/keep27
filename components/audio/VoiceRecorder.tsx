"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { AlertCircle, Check, Mic, Pause, Play, RotateCcw, Square } from "lucide-react";
import { SpringButton } from "@/components/ui/SpringButton";
import { ensureUniversalAudioBlob } from "@/lib/audioFormat";
import { MAX_DAILY_VOICE_NOTES, MAX_VOICE_DURATION_SEC, formatDuration } from "@/lib/utils";

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceRecorderProps {
  dateKey: string;
  usedForDate?: number;
  maxPerDay?: number;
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
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/mp4";
  // Prefer MP4/AAC first for universal iOS Safari + Android + Desktop playback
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

export function VoiceRecorder({
  dateKey,
  usedForDate = 0,
  maxPerDay = MAX_DAILY_VOICE_NOTES,
  onSave,
  onCancel,
}: VoiceRecorderProps) {
  const remainingToday = Math.max(0, maxPerDay - usedForDate);
  const limitReached = remainingToday <= 0;
  const [phase, setPhase] = useState<"idle" | "recording" | "paused" | "review">("idle");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveBars, setLiveBars] = useState<number[]>(() => Array(28).fill(0.14));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [transcript, setTranscript] = useState("");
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
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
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
    if (speechRef.current) {
      try {
        speechRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      speechRef.current = null;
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
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [cleanupHardware, previewUrl]);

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
      setTranscript("");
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

      // AudioContext for real-time minimalist waveform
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

      // Optional progressive-enhancement live transcript via Web Speech API
      const SpeechCtor =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
          .webkitSpeechRecognition;

      if (SpeechCtor) {
        try {
          const recognition = new SpeechCtor();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = "en-US";
          let finalized = "";
          recognition.onresult = (event) => {
            let interim = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const seg = event.results[i][0]?.transcript ?? "";
              if (event.results[i].isFinal) {
                finalized += `${seg} `;
              } else {
                interim += seg;
              }
            }
            setTranscript((finalized + interim).trim());
          };
          recognition.onerror = () => {
            // Silently degrade — audio recording itself continues unaffected
          };
          recognition.start();
          speechRef.current = recognition;
        } catch {
          // Ignore SpeechRecognition errors
        }
      }

      mediaRecorderRef.current = recorder;
      recorder.start(200);
      setPhase("recording");

      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= MAX_VOICE_DURATION_SEC) {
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
        if (elapsedRef.current >= MAX_VOICE_DURATION_SEC) {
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
    setTranscript("");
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
    } else {
      void audio.play().then(() => setPreviewPlaying(true)).catch(() => {});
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
        title: title.trim() || `Voice reflection · ${nowLabel}`,
        durationSec: Math.max(1, elapsedSec),
        mimeType: prepared.mimeType,
        blob: prepared.blob,
        transcript: transcript.trim() || undefined,
        waveform: downsampleWaveform(recordedLevelsRef.current, 32),
      });
      resetRecording();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200/80 bg-red-50/60 p-3 text-[12.5px] leading-relaxed text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Waveform visualizer & timer surface */}
      <div className="flex flex-col items-center rounded-2xl border border-neutral-200/70 bg-[#FAFAFA] px-4 py-6">
        <div className="mb-3 flex items-center gap-2">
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

        <p className="text-[32px] font-semibold tracking-[-0.03em] tabular-nums text-[#111111]">
          {formatDuration(elapsedSec)}
        </p>
        <p className="mt-1 text-center text-[11.5px] tabular-nums text-neutral-400">
          {limitReached && phase === "idle"
            ? `${maxPerDay}/${maxPerDay} free voice notes used today · Unlimited with keep27 Pro (coming soon)`
            : `${remainingToday} of ${maxPerDay} free voice notes left today · max ${formatDuration(MAX_VOICE_DURATION_SEC)}`}
        </p>

        {/* Minimalist 28-bar waveform */}
        <div
          aria-hidden="true"
          className="mt-5 flex h-12 w-full items-center justify-center gap-[3px]"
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

        {/* Controls */}
        <div className="mt-6 flex items-center gap-3">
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
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#111111] px-5 text-[13.5px] font-medium text-[#FAFAFA] hover:bg-neutral-800"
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
                onEnded={() => setPreviewPlaying(false)}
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

      {/* Review details (title + optional transcript / summary) */}
      {(phase === "review" || transcript.length > 0) && (
        <div className="space-y-3">
          <div>
            <label
              htmlFor="voice-title"
              className="mb-1.5 block text-[12px] font-medium text-neutral-500"
            >
              Title <span className="text-neutral-400">(optional)</span>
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

          <div>
            <label
              htmlFor="voice-transcript"
              className="mb-1.5 block text-[12px] font-medium text-neutral-500"
            >
              Transcript / summary note <span className="text-neutral-400">(optional)</span>
            </label>
            <textarea
              id="voice-transcript"
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Auto-transcribed when supported, or jot a quick highlight..."
              className="w-full resize-none rounded-xl border border-neutral-200/80 bg-[#FAFAFA] p-3 text-[13.5px] leading-relaxed text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      )}

      {phase === "review" && (
        <div className="flex items-center justify-end gap-2 pt-1">
          {onCancel && (
            <SpringButton variant="secondary" onClick={onCancel}>
              Cancel
            </SpringButton>
          )}
          <SpringButton
            onClick={handleSave}
            disabled={saving || !recordedBlob}
            statusKey={saving ? "saving" : "save"}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
            {saving ? "Saving..." : "Save voice note"}
          </SpringButton>
        </div>
      )}
    </div>
  );
}
