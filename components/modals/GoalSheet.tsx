"use client";

import React, { useEffect, useState } from "react";
import { CheckSquare, DollarSign, Hash, Percent, Sparkles } from "lucide-react";
import { BottomSheet } from "./BottomSheet";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { SpringButton } from "@/components/ui/SpringButton";
import type { Goal, GoalCategory, GoalFrequency, GoalTrackingType } from "@/lib/types";
import {
  cn,
  detectGoalDefaultsFromTitle,
  formatGoalNumber,
  getEffectiveTrackingType,
  parseNumericInput,
} from "@/lib/utils";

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
    trackingType: GoalTrackingType;
    currency?: string;
    unit?: string;
    targetCount: number;
    deadline?: string;
    tag?: string;
  }) => void;
}

const CATEGORY_OPTIONS: Array<{ value: GoalCategory; label: string; description: string }> = [
  { value: "daily", label: "Daily Habit", description: "Check in every day" },
  { value: "weekly", label: "Weekly Target", description: "Hit a count each week" },
  { value: "milestone", label: "Yearly / Long-Term", description: "Track toward a big target" },
];

const CURRENCY_OPTIONS = [
  { value: "$", label: "$ · USD" },
  { value: "₦", label: "₦ · NGN" },
  { value: "£", label: "£ · GBP" },
  { value: "€", label: "€ · EUR" },
];

const UNIT_PRESETS = ["books", "pages", "km", "hours", "sessions", "clients"];

const TRACKING_MODES: Array<{
  id: GoalTrackingType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: "habit", label: "Check-in", desc: "Done / not done", icon: CheckSquare },
  { id: "money", label: "Money", desc: "e.g. $100,000", icon: DollarSign },
  { id: "count", label: "Number", desc: "e.g. 24 books", icon: Hash },
  { id: "percent", label: "Percent", desc: "0% to 100%", icon: Percent },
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
  const [trackingType, setTrackingType] = useState<GoalTrackingType>("habit");
  const [currency, setCurrency] = useState("$");
  const [unit, setUnit] = useState("");
  const [targetInput, setTargetInput] = useState("1");
  const [deadline, setDeadline] = useState("");
  const [tag, setTag] = useState("Personal");

  useEffect(() => {
    if (!open) return;
    if (editingGoal) {
      const resolved = getEffectiveTrackingType(editingGoal);
      setTitle(editingGoal.title);
      setNote(editingGoal.note ?? "");
      setCategory(editingGoal.category);
      setTrackingType(resolved);
      setCurrency(editingGoal.currency || "$");
      setUnit(editingGoal.unit || "");
      setTargetInput(
        resolved === "habit"
          ? "1"
          : resolved === "percent"
          ? "100"
          : String(editingGoal.targetCount)
      );
      setDeadline(editingGoal.deadline ?? "");
      setTag(editingGoal.tag ?? "Personal");
    } else {
      setTitle("");
      setNote("");
      setCategory("milestone");
      setTrackingType("money");
      setCurrency("$");
      setUnit("");
      setTargetInput("100000");
      setDeadline("");
      setTag(availableTags[0] ?? "Personal");
    }
  }, [open, editingGoal, availableTags]);

  const handleCategoryChange = (next: GoalCategory) => {
    setCategory(next);
    if (next === "daily") {
      setTrackingType("habit");
      setTargetInput("1");
    } else if (next === "weekly" && trackingType === "habit") {
      setTrackingType("count");
      setTargetInput("4");
      setUnit((u) => u || "sessions");
    } else if (next === "milestone" && trackingType === "habit") {
      setTrackingType("count");
      setTargetInput("10");
    }
  };

  const handleTrackingChange = (next: GoalTrackingType) => {
    setTrackingType(next);
    if (next === "habit") {
      setCategory("daily");
      setTargetInput("1");
    } else if (next === "percent") {
      if (category === "daily") setCategory("milestone");
      setTargetInput("100");
    } else if (next === "money") {
      if (category === "daily") setCategory("milestone");
      const current = parseNumericInput(targetInput);
      if (current <= 100) setTargetInput("100000");
    } else {
      if (category === "daily") setCategory("weekly");
      const current = parseNumericInput(targetInput);
      if (current <= 1 || current === 100000) setTargetInput("12");
    }
  };

  const detectedMoney = !editingGoal ? detectGoalDefaultsFromTitle(title) : {};
  const showAutoFillSuggestion =
    Boolean(detectedMoney.trackingType === "money" && detectedMoney.targetCount) &&
    (trackingType !== "money" ||
      parseNumericInput(targetInput) !== detectedMoney.targetCount ||
      currency !== detectedMoney.currency);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const rawTarget = parseNumericInput(targetInput);
    const parsedTarget =
      trackingType === "habit"
        ? 1
        : trackingType === "percent"
        ? 100
        : Math.max(1, Math.min(1_000_000_000_000, rawTarget || 1));

    const frequency: GoalFrequency =
      trackingType === "habit"
        ? "daily"
        : category === "weekly"
        ? "weekly"
        : "once";

    onSave({
      title: title.trim(),
      note: note.trim() || undefined,
      category: trackingType === "habit" ? "daily" : category,
      frequency,
      trackingType,
      currency: trackingType === "money" ? currency : undefined,
      unit: trackingType === "count" ? unit.trim() || undefined : undefined,
      targetCount: parsedTarget,
      deadline: deadline || undefined,
      tag: tag || undefined,
    });
    onClose();
  };

  const parsedPreview = parseNumericInput(targetInput);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={editingGoal ? "Edit goal" : "New goal"}
      subtitle="Choose how you want to measure progress toward it."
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
            placeholder="e.g., Make $100,000 this year or Read 12 books"
            className="h-10 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[14px] text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
          />
          {showAutoFillSuggestion && detectedMoney.targetCount && (
            <button
              type="button"
              onClick={() => {
                setCategory("milestone");
                setTrackingType("money");
                setCurrency(detectedMoney.currency || "$");
                setTargetInput(String(detectedMoney.targetCount));
              }}
              className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200/90 bg-[#FAFAFA] px-3 py-1 text-[11.5px] font-medium text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
            >
              <Sparkles className="h-3 w-3" strokeWidth={1.7} />
              Track as {detectedMoney.currency}
              {formatGoalNumber(detectedMoney.targetCount)} money goal
            </button>
          )}
        </div>

        {/* How to measure progress */}
        <div>
          <span className="mb-1.5 block text-[12px] font-medium text-neutral-500">
            How do you want to track it?
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TRACKING_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = trackingType === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => handleTrackingChange(mode.id)}
                  style={
                    active
                      ? { backgroundColor: "#111111", borderColor: "#111111", color: "#FAFAFA" }
                      : undefined
                  }
                  className={cn(
                    "flex cursor-pointer flex-col items-start rounded-xl border p-2.5 text-left transition-colors",
                    active
                      ? "border-[#111111] bg-[#111111] text-white"
                      : "border-neutral-200/80 bg-[#FAFAFA] text-[#111111] hover:border-neutral-300 hover:bg-white"
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.65} />
                  <span className="mt-1.5 text-[12.5px] font-semibold leading-none">
                    {mode.label}
                  </span>
                  <span
                    className={cn(
                      "mt-0.5 text-[10.5px] leading-tight",
                      active ? "text-neutral-300" : "text-neutral-400"
                    )}
                  >
                    {mode.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Target / Currency / Unit inputs based on tracking style */}
        {trackingType === "money" && (
          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-5">
              <CustomDropdown
                label="Currency"
                value={currency}
                options={CURRENCY_OPTIONS}
                onChange={setCurrency}
              />
            </div>
            <div className="col-span-7">
              <label
                htmlFor="goal-money-target"
                className="mb-1.5 block text-[12px] font-medium text-neutral-500"
              >
                Target amount
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[13.5px] font-medium text-neutral-400">
                  {currency}
                </span>
                <input
                  id="goal-money-target"
                  type="text"
                  inputMode="decimal"
                  required
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  placeholder="100,000"
                  className="h-10 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] pr-3 pl-8 text-[14px] tabular-nums text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>
              {parsedPreview > 0 && (
                <p className="mt-1 text-[11px] tabular-nums text-neutral-400">
                  Target: {currency}
                  {formatGoalNumber(parsedPreview)}
                </p>
              )}
            </div>
          </div>
        )}

        {trackingType === "count" && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="goal-count-target"
                  className="mb-1.5 block text-[12px] font-medium text-neutral-500"
                >
                  Target number
                </label>
                <input
                  id="goal-count-target"
                  type="text"
                  inputMode="decimal"
                  required
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  placeholder="e.g., 12"
                  className="h-10 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[14px] tabular-nums text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="goal-unit"
                  className="mb-1.5 block text-[12px] font-medium text-neutral-500"
                >
                  Unit <span className="text-neutral-400">(optional)</span>
                </label>
                <input
                  id="goal-unit"
                  type="text"
                  maxLength={24}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="books, km, hrs..."
                  className="h-10 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[13.5px] text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {UNIT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setUnit(preset)}
                  className={cn(
                    "cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                    unit === preset
                      ? "border-[#111111] bg-[#111111] text-white"
                      : "border-neutral-200/80 bg-[#FAFAFA] text-neutral-500 hover:border-neutral-300 hover:text-[#111111]"
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        )}

        {trackingType === "percent" && (
          <div className="rounded-xl border border-neutral-200/70 bg-[#FAFAFA] px-3.5 py-2.5 text-[12.5px] text-neutral-500">
            Track progress smoothly from <strong className="text-[#111111]">0%</strong> to{" "}
            <strong className="text-[#111111]">100%</strong> with quick increments or an exact
            percentage.
          </div>
        )}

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
            placeholder="Why this matters or how you'll reach it"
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
            label="Tag"
            value={tag}
            options={availableTags.map((t) => ({ value: t, label: t }))}
            onChange={setTag}
          />
        </div>

        <CustomDatePicker
          mode="future"
          value={deadline}
          onChange={setDeadline}
          label={
            <span>
              Target date <span className="text-neutral-400">(optional)</span>
            </span>
          }
        />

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
