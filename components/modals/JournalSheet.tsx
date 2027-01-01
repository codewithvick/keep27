"use client";

import React, { useEffect, useState } from "react";
import { Plus, RefreshCw, X } from "lucide-react";
import { BottomSheet } from "./BottomSheet";
import { ConfirmModal } from "./ConfirmModal";
import { SpringButton } from "@/components/ui/SpringButton";
import type { JournalEntry, WinItem } from "@/lib/types";
import { REFLECTION_PROMPTS, cn, createId, getPromptForDate, toDateKey } from "@/lib/utils";

interface JournalSheetProps {
  open: boolean;
  onClose: () => void;
  entry?: JournalEntry | null;
  defaultDateKey?: string;
  availableTags: string[];
  onAddCustomTag: (tag: string) => void;
  onSave: (data: {
    dateKey: string;
    prompt: string;
    reflection: string;
    tags: string[];
    wins: WinItem[];
  }) => void;
}

export function JournalSheet({
  open,
  onClose,
  entry,
  defaultDateKey,
  availableTags,
  onAddCustomTag,
  onSave,
}: JournalSheetProps) {
  const [dateKey, setDateKey] = useState(defaultDateKey || toDateKey());
  const [prompt, setPrompt] = useState("");
  const [reflection, setReflection] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [wins, setWins] = useState<WinItem[]>([]);
  const [newWinText, setNewWinText] = useState("");
  const [customTagInput, setCustomTagInput] = useState("");
  const [showCustomTag, setShowCustomTag] = useState(false);
  const [winToDelete, setWinToDelete] = useState<WinItem | null>(null);

  useEffect(() => {
    if (!open) return;
    if (entry) {
      setDateKey(entry.dateKey);
      setPrompt(entry.prompt);
      setReflection(entry.reflection);
      setTags(entry.tags);
      setWins(entry.wins);
    } else {
      const dk = defaultDateKey || toDateKey();
      setDateKey(dk);
      setPrompt(getPromptForDate(dk));
      setReflection("");
      setTags([]);
      setWins([]);
    }
    setNewWinText("");
    setCustomTagInput("");
    setShowCustomTag(false);
  }, [open, entry, defaultDateKey]);

  const cyclePrompt = () => {
    const idx = REFLECTION_PROMPTS.indexOf(prompt as (typeof REFLECTION_PROMPTS)[number]);
    const next = REFLECTION_PROMPTS[(idx + 1) % REFLECTION_PROMPTS.length];
    setPrompt(next);
  };

  const toggleTag = (t: string) => {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const handleCreateCustomTag = () => {
    const clean = customTagInput.trim();
    if (!clean) return;
    onAddCustomTag(clean);
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setCustomTagInput("");
    setShowCustomTag(false);
  };

  const handleAddWin = () => {
    const clean = newWinText.trim();
    if (!clean) return;
    setWins((prev) => [
      { id: createId("win"), text: clean, createdAt: new Date().toISOString() },
      ...prev,
    ]);
    setNewWinText("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      dateKey,
      prompt: prompt.trim() || getPromptForDate(dateKey),
      reflection,
      tags,
      wins,
    });
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={entry ? "Edit journal entry" : "Daily journal"}
      subtitle="Supports **bold**, *italic*, - bullets, and > quotes."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="journal-date"
            className="text-[12px] font-medium text-neutral-500"
          >
            Entry date
          </label>
          <input
            id="journal-date"
            type="date"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            className="h-8 rounded-lg border border-neutral-200/80 bg-[#FAFAFA] px-2.5 text-[12.5px] font-medium tabular-nums text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Reflection prompt */}
        <div className="rounded-2xl border border-neutral-200/70 bg-[#FAFAFA] p-3">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
              Reflection prompt
            </span>
            <button
              type="button"
              onClick={cyclePrompt}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium text-neutral-500 transition-colors hover:bg-neutral-200/60 hover:text-[#111111]"
            >
              <RefreshCw className="h-3 w-3" strokeWidth={1.5} />
              Shuffle
            </button>
          </div>
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full bg-transparent text-[13.5px] font-medium tracking-[-0.01em] text-[#111111] focus:outline-none"
          />
        </div>

        {/* Freeform markdown-lite reflection */}
        <div>
          <label
            htmlFor="journal-reflection"
            className="mb-1.5 block text-[12px] font-medium text-neutral-500"
          >
            Notes &amp; reflection
          </label>
          <textarea
            id="journal-reflection"
            rows={5}
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="Write freely about how today unfolded..."
            className="w-full resize-none rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-3.5 text-[14px] leading-relaxed text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
          />
        </div>

        {/* What I Achieved Today */}
        <div>
          <span className="mb-1.5 block text-[12px] font-medium text-neutral-500">
            What I achieved today
          </span>
          <div className="flex gap-2">
            <input
              type="text"
              value={newWinText}
              onChange={(e) => setNewWinText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddWin();
                }
              }}
              placeholder="Add an achievement..."
              className="h-9 flex-1 rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3 text-[13.5px] text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
            />
            <SpringButton variant="secondary" size="sm" onClick={handleAddWin} className="h-9">
              <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
              Add
            </SpringButton>
          </div>

          {wins.length > 0 && (
            <ul className="mt-2.5 space-y-1.5">
              {wins.map((w) => (
                <li
                  key={w.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200/60 bg-white px-3 py-2 text-[13px] text-neutral-700"
                >
                  <span className="min-w-0 flex-1 break-words">{w.text}</span>
                  <button
                    type="button"
                    aria-label="Remove achievement"
                    onClick={() => setWinToDelete(w)}
                    className="shrink-0 cursor-pointer rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Tags */}
        <div>
          <span className="mb-1.5 block text-[12px] font-medium text-neutral-500">
            Tags
          </span>
          <div className="flex flex-wrap gap-1.5">
            {availableTags.map((t) => {
              const active = tags.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTag(t)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
                    active
                      ? "border-[#111111] bg-[#111111] text-[#FAFAFA]"
                      : "border-neutral-200/80 bg-white text-neutral-600 hover:border-neutral-300"
                  )}
                >
                  {t}
                </button>
              );
            })}
            {!showCustomTag ? (
              <button
                type="button"
                onClick={() => setShowCustomTag(true)}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-neutral-300 px-3 py-1 text-[12px] font-medium text-neutral-500 hover:border-neutral-400 hover:text-[#111111]"
              >
                <Plus className="h-3 w-3" strokeWidth={1.5} />
                New tag
              </button>
            ) : (
              <div className="inline-flex items-center gap-1">
                <input
                  type="text"
                  autoFocus
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCreateCustomTag();
                    }
                  }}
                  placeholder="Tag name"
                  className="h-7 w-24 rounded-full border border-neutral-300 bg-white px-2.5 text-[12px] text-[#111111] focus:border-[#111111] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCreateCustomTag}
                  className="rounded-full bg-[#111111] px-2.5 py-1 text-[11.5px] font-medium text-white"
                >
                  Add
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <SpringButton variant="secondary" onClick={onClose}>
            Cancel
          </SpringButton>
          <SpringButton type="submit">Save entry</SpringButton>
        </div>
      </form>

      <ConfirmModal
        open={Boolean(winToDelete)}
        title="Remove this achievement?"
        description={`"${winToDelete?.text ?? ""}" will be removed from this journal entry.`}
        confirmLabel="Remove"
        onCancel={() => setWinToDelete(null)}
        onConfirm={() => {
          if (!winToDelete) return;
          setWins((prev) => prev.filter((item) => item.id !== winToDelete.id));
          setWinToDelete(null);
        }}
      />
    </BottomSheet>
  );
}
