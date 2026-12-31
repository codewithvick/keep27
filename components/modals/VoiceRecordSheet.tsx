"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";
import { VoiceRecorder } from "@/components/audio/VoiceRecorder";

interface VoiceRecordSheetProps {
  open: boolean;
  onClose: () => void;
  dateKey: string;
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
  onSave,
}: VoiceRecordSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Voice journal"
      subtitle="Talk through what you did today. Stored privately on your device."
    >
      <VoiceRecorder
        dateKey={dateKey}
        onCancel={onClose}
        onSave={async (payload) => {
          await onSave(payload);
          onClose();
        }}
      />
    </BottomSheet>
  );
}
