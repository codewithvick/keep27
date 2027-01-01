"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Mic, Pencil, Plus, Sparkles, Trash2, Volume2, VolumeX } from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { SpringButton } from "@/components/ui/SpringButton";
import { AudioNotePlayer } from "@/components/audio/AudioNotePlayer";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import { MarkdownLite } from "@/lib/markdown";
import { speakText, stopSpeaking } from "@/lib/transcribe";
import { useKeep27Store } from "@/lib/useKeep27Store";
import { useToast } from "@/components/ui/ToastProvider";
import type { JournalEntry, VoiceNote } from "@/lib/types";
import { formatEntryDateHeading, formatTime } from "@/lib/utils";

interface JournalViewProps {
  onNewEntry: () => void;
  onEditEntry: (entry: JournalEntry) => void;
  onRecordForDate: (dateKey: string) => void;
}

export function JournalView({
  onNewEntry,
  onEditEntry,
  onRecordForDate,
}: JournalViewProps) {
  const {
    state,
    allTags,
    deleteJournalEntry,
    updateVoiceNoteTranscript,
    deleteVoiceNote,
    getVoiceNoteBlob,
  } = useKeep27Store();
  const { showToast } = useToast();

  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [entryToDelete, setEntryToDelete] = useState<JournalEntry | null>(null);
  const [voiceToDelete, setVoiceToDelete] = useState<VoiceNote | null>(null);
  const [speakingEntryId, setSpeakingEntryId] = useState<string | null>(null);

  const toggleSpeakEntry = (entry: JournalEntry) => {
    if (speakingEntryId === entry.id) {
      stopSpeaking();
      setSpeakingEntryId(null);
      return;
    }
    const textParts = [
      entry.reflection,
      entry.wins.length > 0 ? `Wins: ${entry.wins.map((w) => w.text).join(". ")}` : "",
    ]
      .filter(Boolean)
      .join(". ");
    if (!textParts.trim()) return;
    const ok = speakText(textParts, () => setSpeakingEntryId(null));
    if (ok) setSpeakingEntryId(entry.id);
  };

  const tagOptions = useMemo(
    () => [
      { value: "all", label: "All tags" },
      ...allTags.map((t) => ({ value: t, label: t })),
    ],
    [allTags]
  );

  const sortOptions: Array<{ value: "newest" | "oldest"; label: string }> = [
    { value: "newest", label: "Newest first" },
    { value: "oldest", label: "Oldest first" },
  ];

  const filteredEntries = useMemo(() => {
    const list = state.entries.filter((entry) => {
      if (selectedTag === "all") return true;
      const inEntryTags = entry.tags.includes(selectedTag);
      const inWinTags = entry.wins.some((w) => w.tag === selectedTag);
      return inEntryTags || inWinTags;
    });
    return [...list].sort((a, b) =>
      sortOrder === "newest"
        ? b.dateKey.localeCompare(a.dateKey)
        : a.dateKey.localeCompare(b.dateKey)
    );
  }, [state.entries, selectedTag, sortOrder]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400">
            Timeline
          </p>
          <h1 className="mt-0.5 text-[24px] font-semibold tracking-[-0.025em] text-[#111111]">
            Journal
          </h1>
        </div>
        <SpringButton size="sm" onClick={onNewEntry}>
          <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
          Entry
        </SpringButton>
      </header>

      {/* Filter & sort bar using custom pill dropdowns */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CustomDropdown
            variant="pill"
            value={selectedTag}
            options={tagOptions}
            onChange={setSelectedTag}
          />
          <CustomDropdown
            variant="pill"
            value={sortOrder}
            options={sortOptions}
            onChange={setSortOrder}
          />
        </div>
        <span className="text-[11.5px] font-medium tabular-nums text-neutral-400">
          {filteredEntries.length} {filteredEntries.length === 1 ? "day" : "days"}
        </span>
      </div>

      {/* Chronological vertical timeline */}
      {filteredEntries.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-200 bg-white px-6 py-12 text-center">
          <BookOpen className="h-6 w-6 text-neutral-300" strokeWidth={1.5} />
          <p className="mt-3 text-[14px] font-medium text-[#111111]">No entries yet</p>
          <p className="mt-1 text-[12.5px] text-neutral-500">
            {selectedTag !== "all"
              ? `Nothing tagged "${selectedTag}" yet.`
              : "Write a reflection, log a win, or record a voice recap."}
          </p>
          <SpringButton size="sm" className="mt-4" onClick={onNewEntry}>
            Start writing
          </SpringButton>
        </div>
      ) : (
        <div className="relative space-y-4 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:w-px before:bg-neutral-200/80">
          <AnimatePresence initial={false}>
            {filteredEntries.map((entry) => {
              const heading = formatEntryDateHeading(entry.dateKey);
              const voices = state.voiceNotes.filter((vn) => vn.dateKey === entry.dateKey);

              return (
                <motion.article
                  key={entry.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="relative pl-7"
                >
                  {/* Timeline node dot */}
                  <span
                    aria-hidden="true"
                    className={`absolute top-4 left-[7px] h-[9px] w-[9px] rounded-full border-2 border-[#FAFAFA] ${
                      heading.isToday ? "bg-[#111111]" : "bg-neutral-300"
                    }`}
                  />

                  <div className="k27-card rounded-[22px] p-4">
                    {/* Entry date header & actions */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#111111]">
                            {heading.primary}
                          </h2>
                          {entry.mood && (
                            <span className="rounded-full border border-neutral-200/70 bg-[#FAFAFA] px-2 py-0.5 text-[10.5px] font-medium capitalize text-neutral-500">
                              {entry.mood}
                            </span>
                          )}
                        </div>
                        <p className="text-[11.5px] tabular-nums text-neutral-400">
                          {heading.secondary}
                        </p>
                      </div>

                      <div className="flex items-center gap-0.5">
                        {(entry.reflection.trim() || entry.wins.length > 0) && (
                          <button
                            type="button"
                            onClick={() => toggleSpeakEntry(entry)}
                            aria-label={speakingEntryId === entry.id ? "Stop reading" : "Read entry aloud"}
                            title={speakingEntryId === entry.id ? "Stop reading" : "Read aloud"}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                          >
                            {speakingEntryId === entry.id ? (
                              <VolumeX className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRecordForDate(entry.dateKey)}
                          aria-label="Record voice note for this day"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                        >
                          <Mic className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditEntry(entry)}
                          aria-label="Edit entry"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEntryToDelete(entry)}
                          aria-label="Delete entry"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>

                    {/* Prompt */}
                    {entry.prompt && (
                      <p className="mt-3 rounded-xl bg-[#FAFAFA] px-3 py-2 text-[12px] font-medium text-neutral-500">
                        {entry.prompt}
                      </p>
                    )}

                    {/* Freeform markdown-lite reflection */}
                    {entry.reflection.trim() && (
                      <div className="mt-3">
                        <MarkdownLite content={entry.reflection} />
                      </div>
                    )}

                    {/* What I Achieved Today */}
                    {entry.wins.length > 0 && (
                      <div className="mt-3.5 border-t border-neutral-100 pt-3">
                        <div className="mb-2 flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 text-neutral-500" strokeWidth={1.5} />
                          <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
                            What I achieved ({entry.wins.length})
                          </span>
                        </div>
                        <ul className="space-y-1.5">
                          {entry.wins.map((w) => (
                            <li
                              key={w.id}
                              className="flex items-start justify-between gap-2 text-[13px] text-neutral-700"
                            >
                              <span className="flex items-start gap-2">
                                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#111111]" />
                                <span>{w.text}</span>
                              </span>
                              <span className="shrink-0 text-[10.5px] tabular-nums text-neutral-400">
                                {formatTime(w.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Audio recordings for this date */}
                    {voices.length > 0 && (
                      <div className="mt-3.5 space-y-2 border-t border-neutral-100 pt-3">
                        <span className="block text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
                          Voice recordings ({voices.length})
                        </span>
                        {voices.map((vn) => (
                          <AudioNotePlayer
                            key={vn.id}
                            note={vn}
                            getBlob={getVoiceNoteBlob}
                            onSaveTranscript={(id, text) => {
                              updateVoiceNoteTranscript(id, text);
                              showToast("Voice note transcribed");
                            }}
                            onDelete={(note) => setVoiceToDelete(note)}
                          />
                        ))}
                      </div>
                    )}

                    {/* Tags */}
                    {entry.tags.length > 0 && (
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {entry.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              setSelectedTag((prev) => (prev === tag ? "all" : tag))
                            }
                            className="rounded-full border border-neutral-200/70 bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-neutral-500 transition-colors hover:border-neutral-300 hover:text-[#111111]"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <ConfirmModal
        open={Boolean(entryToDelete)}
        title="Delete this journal entry?"
        description="This removes the written reflection, achievements, and any voice recordings saved on this date."
        confirmLabel="Delete entry"
        onCancel={() => setEntryToDelete(null)}
        onConfirm={async () => {
          if (!entryToDelete) return;
          await deleteJournalEntry(entryToDelete.id);
          setEntryToDelete(null);
          showToast("Entry deleted", "default");
        }}
      />

      <ConfirmModal
        open={Boolean(voiceToDelete)}
        title="Delete voice recording?"
        description="This audio clip will be permanently removed from your device."
        confirmLabel="Delete"
        onCancel={() => setVoiceToDelete(null)}
        onConfirm={async () => {
          if (!voiceToDelete) return;
          await deleteVoiceNote(voiceToDelete.id);
          setVoiceToDelete(null);
          showToast("Voice note deleted", "default");
        }}
      />
    </div>
  );
}
