"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, Pause, Play, RefreshCw, Trash2, Volume2, VolumeX } from "lucide-react";
import { speakText, stopSpeaking, transcribeAudioBlob, type TranscribeProgress } from "@/lib/transcribe";
import type { VoiceNote } from "@/lib/types";
import { cn, formatDuration, formatTime } from "@/lib/utils";

interface AudioNotePlayerProps {
  note: VoiceNote;
  getBlob: (id: string) => Promise<Blob | null>;
  onSaveTranscript?: (id: string, transcript: string) => void;
  onDelete?: (note: VoiceNote) => void;
  compact?: boolean;
}

/**
 * Custom minimalist audio player with Telegram-style A→ open-source Whisper
 * voice transcription (runs privately in-browser) and Read Aloud playback.
 */
export function AudioNotePlayer({
  note,
  getBlob,
  onSaveTranscript,
  onDelete,
  compact = false,
}: AudioNotePlayerProps) {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(note.durationSec);
  const [showTranscript, setShowTranscript] = useState(Boolean(note.transcript));

  const [transcribing, setTranscribing] = useState(false);
  const [progress, setProgress] = useState<TranscribeProgress | null>(null);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobRef = useRef<Blob | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (speaking) stopSpeaking();
    };
  }, [audioUrl, speaking]);

  const loadBlob = async (): Promise<Blob | null> => {
    if (blobRef.current) return blobRef.current;
    const fetched = await getBlob(note.id);
    if (fetched) blobRef.current = fetched;
    return fetched;
  };

  const ensureLoadedAndPlay = async () => {
    if (!audioUrl) {
      setLoading(true);
      const blob = await loadBlob();
      setLoading(false);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      window.setTimeout(() => {
        const el = audioRef.current;
        if (!el) return;
        void el.play().then(() => setPlaying(true)).catch(() => {});
      }, 40);
      return;
    }

    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  const handleTranscribe = async (forceRerun: boolean = false) => {
    // If already transcribed and not forcing re-run, just toggle visibility like Telegram A→
    if (note.transcript && !forceRerun) {
      setShowTranscript((s) => !s);
      return;
    }

    if (transcribing) return;
    setTranscribeError(null);
    setTranscribing(true);
    setShowTranscript(true);

    try {
      const blob = await loadBlob();
      if (!blob) {
        throw new Error("Audio file isn't available yet. Try playing it once first.");
      }
      const text = await transcribeAudioBlob(blob, (p) => setProgress(p));
      onSaveTranscript?.(note.id, text);
      setShowTranscript(true);
    } catch (err) {
      setTranscribeError(
        err instanceof Error ? err.message : "Could not transcribe this recording."
      );
    } finally {
      setTranscribing(false);
      setProgress(null);
    }
  };

  const handleSpeakTranscript = () => {
    if (!note.transcript) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const ok = speakText(note.transcript, () => setSpeaking(false));
    if (ok) setSpeaking(true);
  };

  const handleScrub = (index: number) => {
    const el = audioRef.current;
    const total = duration || note.durationSec || 1;
    const ratio = index / Math.max(1, note.waveform.length - 1);
    const targetSec = ratio * total;
    if (el && audioUrl) {
      el.currentTime = targetSec;
      setCurrentTime(targetSec);
    }
  };

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const bars = note.waveform.length > 0 ? note.waveform : Array(24).fill(0.35);

  return (
    <div
      className={cn(
        "rounded-2xl border border-neutral-200/75 bg-[#FAFAFA] transition-colors",
        compact ? "p-3" : "p-3.5"
      )}
    >
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            setPlaying(false);
            setCurrentTime(0);
          }}
          className="hidden"
        />
      )}

      <div className="flex items-center gap-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={ensureLoadedAndPlay}
          disabled={loading}
          aria-label={playing ? `Pause ${note.title}` : `Play ${note.title}`}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#111111] text-[#FAFAFA] transition-colors hover:bg-neutral-800 disabled:opacity-50"
        >
          {playing ? (
            <Pause className="h-3.5 w-3.5 fill-current" strokeWidth={1.5} />
          ) : (
            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" strokeWidth={1.5} />
          )}
        </motion.button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[13px] font-medium tracking-[-0.01em] text-[#111111]">
              {note.title}
            </p>
            <span className="shrink-0 text-[11px] tabular-nums text-neutral-400">
              {playing || currentTime > 0
                ? `${formatDuration(currentTime)} / ${formatDuration(duration)}`
                : formatDuration(duration)}
            </span>
          </div>

          {/* Interactive minimalist waveform scrub bar */}
          <div
            className="mt-2 flex h-6 items-center gap-[2.5px]"
            role="group"
            aria-label="Audio waveform"
          >
            {bars.map((amp, idx) => {
              const barRatio = idx / Math.max(1, bars.length - 1);
              const filled = barRatio <= progressRatio && (playing || currentTime > 0);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleScrub(idx)}
                  aria-label={`Seek to ${Math.round(barRatio * 100)}%`}
                  className="flex h-full flex-1 cursor-pointer items-center justify-center focus:outline-none"
                >
                  <span
                    style={{ height: `${Math.max(20, Math.round(amp * 100))}%` }}
                    className={cn(
                      "block w-[2.5px] rounded-full transition-colors duration-150",
                      filled ? "bg-[#111111]" : "bg-neutral-300 hover:bg-neutral-400"
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Telegram-style A→ Transcribe button + Delete */}
        <div className="flex shrink-0 items-center gap-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => void handleTranscribe(false)}
            disabled={transcribing}
            title={note.transcript ? "Show or hide transcript" : "Transcribe voice to text"}
            aria-label={note.transcript ? "Toggle transcript" : "Transcribe voice note"}
            className={cn(
              "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold tracking-[-0.01em] transition-colors",
              showTranscript && note.transcript
                ? "border-[#111111] bg-[#111111] text-[#FAFAFA]"
                : "border-neutral-200/90 bg-white text-[#111111] hover:border-neutral-300 hover:bg-neutral-50"
            )}
          >
            {transcribing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.8} />
            ) : (
              <span>A→</span>
            )}
          </motion.button>

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(note)}
              aria-label="Delete voice note"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-200/60 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {!compact && (
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-400">
          <span>Recorded · {formatTime(note.createdAt)}</span>
          {!note.transcript && !transcribing && (
            <button
              type="button"
              onClick={() => void handleTranscribe(true)}
              className="cursor-pointer font-medium text-neutral-500 hover:text-[#111111]"
            >
              Transcribe
            </button>
          )}
        </div>
      )}

      {/* Live transcription progress / result drawer (Telegram-style smooth expand) */}
      <AnimatePresence initial={false}>
        {(transcribing || transcribeError || (showTranscript && note.transcript)) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 border-t border-neutral-200/75 pt-2.5">
              {transcribing && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11.5px] text-neutral-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="h-3 w-3 animate-spin text-[#111111]" strokeWidth={1.8} />
                      {progress?.label || "Preparing open-source voice model..."}
                    </span>
                    {progress?.percent !== undefined && (
                      <span className="tabular-nums font-medium text-[#111111]">
                        {progress.percent}%
                      </span>
                    )}
                  </div>
                  {progress?.percent !== undefined && (
                    <div className="h-1 w-full overflow-hidden rounded-full bg-neutral-200/80">
                      <div
                        style={{ width: `${progress.percent}%` }}
                        className="h-full rounded-full bg-[#111111] transition-all duration-200"
                      />
                    </div>
                  )}
                </div>
              )}

              {transcribeError && (
                <p className="text-[12px] text-red-600">{transcribeError}</p>
              )}

              {!transcribing && note.transcript && showTranscript && (
                <div className="space-y-2">
                  <p className="text-[13px] leading-relaxed text-neutral-700">
                    {note.transcript}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-neutral-400">
                    <button
                      type="button"
                      onClick={handleSpeakTranscript}
                      className="inline-flex cursor-pointer items-center gap-1 font-medium text-neutral-500 hover:text-[#111111]"
                    >
                      {speaking ? (
                        <>
                          <VolumeX className="h-3 w-3" strokeWidth={1.6} />
                          Stop reading
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" strokeWidth={1.6} />
                          Read aloud
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleTranscribe(true)}
                      className="inline-flex cursor-pointer items-center gap-1 font-medium text-neutral-400 hover:text-[#111111]"
                    >
                      <RefreshCw className="h-2.5 w-2.5" strokeWidth={1.6} />
                      Re-transcribe
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
