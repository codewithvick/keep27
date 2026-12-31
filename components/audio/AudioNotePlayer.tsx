"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { FileText, Pause, Play, Trash2 } from "lucide-react";
import type { VoiceNote } from "@/lib/types";
import { cn, formatDuration, formatTime } from "@/lib/utils";

interface AudioNotePlayerProps {
  note: VoiceNote;
  getBlob: (id: string) => Promise<Blob | null>;
  onDelete?: (note: VoiceNote) => void;
  compact?: boolean;
}

/**
 * Custom minimalist audio player (zero native browser audio chrome).
 * Streams persisted audio Blobs directly from IndexedDB.
 */
export function AudioNotePlayer({
  note,
  getBlob,
  onDelete,
  compact = false,
}: AudioNotePlayerProps) {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(note.durationSec);
  const [showTranscript, setShowTranscript] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const ensureLoadedAndPlay = async () => {
    if (!audioUrl) {
      setLoading(true);
      const blob = await getBlob(note.id);
      setLoading(false);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      // Wait for audio element to bind src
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
        "rounded-2xl border border-neutral-200/70 bg-[#FAFAFA] transition-colors",
        compact ? "p-2.5" : "p-3"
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
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[#FAFAFA] transition-colors hover:bg-neutral-800 disabled:opacity-50"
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
                  className="flex h-full flex-1 items-center justify-center focus:outline-none"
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

        <div className="flex shrink-0 items-center gap-0.5">
          {note.transcript && (
            <button
              type="button"
              onClick={() => setShowTranscript((s) => !s)}
              aria-label="Toggle transcript"
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-lg transition-colors",
                showTranscript
                  ? "bg-neutral-200/80 text-[#111111]"
                  : "text-neutral-400 hover:bg-neutral-200/50 hover:text-[#111111]"
              )}
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(note)}
              aria-label="Delete voice note"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-200/50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {!compact && (
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-400">
          <span>Saved locally · {formatTime(note.createdAt)}</span>
          {note.transcript && !showTranscript && (
            <button
              type="button"
              onClick={() => setShowTranscript(true)}
              className="font-medium text-neutral-500 hover:text-[#111111]"
            >
              Read note
            </button>
          )}
        </div>
      )}

      {showTranscript && note.transcript && (
        <p className="mt-2.5 border-t border-neutral-200/70 pt-2.5 text-[12.5px] leading-relaxed text-neutral-600">
          {note.transcript}
        </p>
      )}
    </div>
  );
}
