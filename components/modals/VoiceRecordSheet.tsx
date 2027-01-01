"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";
import { VoiceRecorder } from "@/components/audio/VoiceRecorder";
import { MAX_DAILY_VOICE_NOTES } from "@/lib/utils";

interface VoiceRecordSheetProps {
  open: boolean;
  onClose: () => void;
  dateKey: string;
  usedForDate?: number;
  isPro?: boolean;
  onOpenUpgrade?: () => void;
  onSave: (payload: {
    dateKey: string;
    title: string;
    durationSec: number;
    mimeType: string;
    blob: Blob;
    transcript?: string;
    waveform: number[];
  }) => Promise<void>;
}

export function VoiceRecordSheet({
  open,
  onClose,
  dateKey,
  usedForDate = 0,
  isPro = false,
  onOpenUpgrade,
  onSave,
}: VoiceRecordSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Voice journal"
      subtitle={
        isPro
          ? "keep27 Pro · Unlimited voice notes (up to 5 min each)."
          : `Up to ${MAX_DAILY_VOICE_NOTES} voice notes per day (max 2 min each).`
      }
    >
      <VoiceRecorder
        dateKey={dateKey}
        usedForDate={usedForDate}
        isPro={isPro}
        onCancel={onClose}
        onOpenUpgrade={
          onOpenUpgrade
            ? () => {
                onClose();
                onOpenUpgrade();
              }
            : undefined
        }
        onSave={async (payload) => {
          await onSave(payload);
          onClose();
        }}
      />
    </BottomSheet>
  );
}
