"use client";

import React, { useEffect, useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { SpringButton } from "@/components/ui/SpringButton";
import type { Goal, GoalCategory, GoalFrequency } from "@/lib/types";

interface GoalSheetProps {
  open: boolean;
  onClose: () => void;
  editingGoal?: Goal | null;
  availableTags: string[];
  onSave: (data: {
    title: string;
    note?: string;
    category: GoalCategory;
    frequency: GoalFrequency;
    targetCount: number;
    deadline?: string;
    tag?: string;
  }) => void;
}

const CATEGORY_OPTIONS: Array<{ value: GoalCategory; label: string; description: string }> = [
  { value: "daily", label: "Daily Habit", description: "Check in every day" },
  { value: "weekly", label: "Weekly Target", description: "Hit a count each week" },
  { value: "milestone", label: "Long-Term Milestone", description: "Track toward a finish line" },
];

const FREQUENCY_OPTIONS: Array<{ value: GoalFrequency; label: string; description: string }> = [
  { value: "daily", label: "Daily", description: "Resets every morning" },
  { value: "weekly", label: "Weekly", description: "Multiple sessions per week" },
  { value: "once", label: "Once", description: "Cumulative milestone" },
];

export function GoalSheet({
  open,
  onClose,
  editingGoal,
  availableTags,
  onSave,
}: GoalSheetProps) {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<GoalCategory>("daily");
  const [frequency, setFrequency] = useState<GoalFrequency>("daily");
  const [targetCount, setTargetCount] = useState("1");
  const [deadline, setDeadline] = useState("");
  const [tag, setTag] = useState("Personal");

  useEffect(() => {
    if (!open) return;
    if (editingGoal) {
      setTitle(editingGoal.title);
      setNote(editingGoal.note ?? "");
      setCategory(editingGoal.category);
      setFrequency(editingGoal.frequency);
      setTargetCount(String(editingGoal.targetCount));
      setDeadline(editingGoal.deadline ?? "");
      setTag(editingGoal.tag ?? "Personal");
    } else {
      setTitle("");
      setNote("");
      setCategory("daily");
      setFrequency("daily");
      setTargetCount("1");
      setDeadline("");
      setTag(availableTags[0] ?? "Personal");
    }
  }, [open, editingGoal, availableTags]);

  const handleCategoryChange = (next: GoalCategory) => {
    setCategory(next);
    if (next === "daily") {
      setFrequency("daily");
      setTargetCount("1");
    } else if (next === "weekly") {
      setFrequency("weekly");
      if (Number(targetCount) <= 1) setTargetCount("4");
    } else {
      setFrequency("once");
      if (Number(targetCount) <= 1) setTargetCount("10");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const parsedTarget = Math.max(1, parseInt(targetCount, 10) || 1);
    onSave({
      title: title.trim(),
      note: note.trim() || undefined,
      category,
      frequency,
      targetCount: frequency === "daily" ? 1 : parsedTarget,
      deadline: deadline || undefined,
      tag: tag || undefined,
    });
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editingGoal ? "Edit goal" : "New goal"}
      subtitle="Keep it small enough to act on today."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="goal-title"
            className="mb-1.5 block text-[12px] font-medium text-neutral-500"
          >
            Goal title
          </label>
          <input
            id="goal-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Read 15 pages before sleep"
            className="h-10 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[14px] text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="goal-note"
            className="mb-1.5 block text-[12px] font-medium text-neutral-500"
          >
            Short intention <span className="text-neutral-400">(optional)</span>
          </label>
          <input
            id="goal-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why this matters or how you'll keep it"
            className="h-10 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[13.5px] text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <CustomDropdown
            label="Category"
            value={category}
            options={CATEGORY_OPTIONS}
            onChange={handleCategoryChange}
          />
          <CustomDropdown
            label="Frequency"
            value={frequency}
            options={FREQUENCY_OPTIONS}
            onChange={(v) => {
              setFrequency(v);
              if (v === "daily") setTargetCount("1");
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="goal-target"
              className="mb-1.5 block text-[12px] font-medium text-neutral-500"
            >
              Target count
            </label>
            <input
              id="goal-target"
              type="number"
              min={1}
              max={999}
              disabled={frequency === "daily"}
              value={frequency === "daily" ? "1" : targetCount}
              onChange={(e) => setTargetCount(e.target.value)}
              className="h-10 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[14px] tabular-nums text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none disabled:opacity-50"
            />
          </div>

          <CustomDropdown
            label="Tag"
            value={tag}
            options={availableTags.map((t) => ({ value: t, label: t }))}
            onChange={setTag}
          />
        </div>

        <div>
          <label
            htmlFor="goal-deadline"
            className="mb-1.5 block text-[12px] font-medium text-neutral-500"
          >
            Target date <span className="text-neutral-400">(optional)</span>
          </label>
          <input
            id="goal-deadline"
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="h-10 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[13.5px] tabular-nums text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <SpringButton variant="secondary" onClick={onClose}>
            Cancel
          </SpringButton>
          <SpringButton type="submit" disabled={!title.trim()}>
            {editingGoal ? "Save changes" : "Create goal"}
          </SpringButton>
        </div>
      </form>
    </BottomSheet>
  );
}
