"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Archive,
  Calculator,
  Calendar,
  Check,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { SpringButton } from "@/components/ui/SpringButton";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import { useKeep27Store } from "@/lib/useKeep27Store";
import { useToast } from "@/components/ui/ToastProvider";
import type { Goal, GoalCategory, GoalStatus } from "@/lib/types";
import {
  cn,
  formatGoalAmount,
  getEffectiveTrackingType,
  getGoalProgress,
  getGoalQuickSteps,
  isGoalDoneToday,
  parseNumericInput,
} from "@/lib/utils";

interface GoalsViewProps {
  onNewGoal: () => void;
  onEditGoal: (goal: Goal) => void;
}

const CATEGORY_META: Array<{ key: GoalCategory; title: string; subtitle: string }> = [
  { key: "daily", title: "Daily Habits", subtitle: "Repeatable anchors kept every day" },
  { key: "weekly", title: "Weekly Targets", subtitle: "Cadence-based rhythms" },
  { key: "milestone", title: "Yearly & Long-Term", subtitle: "Measured progress over time" },
];

export function GoalsView({ onNewGoal, onEditGoal }: GoalsViewProps) {
  const {
    state,
    todayKey,
    toggleDailyGoal,
    incrementGoal,
    setGoalProgress,
    setGoalStatus,
    deleteGoal,
  } = useKeep27Store();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<GoalStatus | "all">("active");
  const [goalToDelete, setGoalToDelete] = useState<Goal | null>(null);
  const [openLogGoalId, setOpenLogGoalId] = useState<string | null>(null);
  const [customValue, setCustomValue] = useState("");
  const [logMode, setLogMode] = useState<"add" | "set">("add");

  const statusOptions: Array<{ value: GoalStatus | "all"; label: string }> = [
    { value: "active", label: "Active" },
    { value: "completed", label: "Completed" },
    { value: "archived", label: "Archived" },
    { value: "all", label: "All goals" },
  ];

  const visibleGoals = useMemo(() => {
    if (statusFilter === "all") return state.goals;
    if (statusFilter === "active") {
      // Keep goals completed today visible so checking off a goal doesn't vanish abruptly
      return state.goals.filter(
        (g) =>
          g.status === "active" ||
          (g.status === "completed" && g.completedDates.includes(todayKey))
      );
    }
    return state.goals.filter((g) => g.status === statusFilter);
  }, [state.goals, statusFilter, todayKey]);

  const activeCount = state.goals.filter((g) => g.status === "active").length;
  const completedCount = state.goals.filter((g) => g.status === "completed").length;

  const openLoggerFor = (goal: Goal) => {
    if (openLogGoalId === goal.id) {
      setOpenLogGoalId(null);
      return;
    }
    setOpenLogGoalId(goal.id);
    setLogMode("add");
    setCustomValue("");
  };

  const handleApplyCustom = (goal: Goal) => {
    const parsed = parseNumericInput(customValue);
    if (logMode === "add") {
      if (parsed <= 0) return;
      const finished = incrementGoal(goal.id, parsed);
      showToast(
        finished
          ? "Goal target reached!"
          : `Added ${formatGoalAmount(goal, parsed, true)}`
      );
    } else {
      const finished = setGoalProgress(goal.id, parsed);
      showToast(
        finished
          ? "Goal target reached!"
          : `Progress set to ${formatGoalAmount(goal, parsed, true)}`
      );
    }
    setCustomValue("");
    setOpenLogGoalId(null);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400">
            Gentle promises
          </p>
          <h1 className="mt-0.5 text-[24px] font-semibold tracking-[-0.025em] text-[#111111]">
            Goals
          </h1>
        </div>
        <SpringButton size="sm" onClick={onNewGoal}>
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
          New goal
        </SpringButton>
      </header>

      {/* Summary & filter */}
      <div className="flex items-center justify-between gap-2">
        <CustomDropdown
          variant="pill"
          value={statusFilter}
          options={statusOptions}
          onChange={setStatusFilter}
        />
        <span className="text-[12px] tabular-nums text-neutral-400">
          {activeCount} active · {completedCount} done
        </span>
      </div>

      {visibleGoals.length === 0 ? (
        <div className="k27-card flex flex-col items-center rounded-[22px] border-dashed px-6 py-12 text-center">
          <Target className="h-6 w-6 text-neutral-300" strokeWidth={1.5} />
          <p className="mt-3 text-[14.5px] font-medium text-[#111111]">
            No {statusFilter === "all" ? "" : statusFilter} goals yet
          </p>
          <p className="mt-1 max-w-[240px] text-[12.5px] leading-relaxed text-neutral-500">
            Track daily habits, money targets like $100k, books read, or percentage milestones.
          </p>
          <SpringButton size="sm" className="mt-4" onClick={onNewGoal}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            Create goal
          </SpringButton>
        </div>
      ) : (
        <div className="space-y-5">
          {CATEGORY_META.map((cat) => {
            const items = visibleGoals.filter((g) => g.category === cat.key);
            if (items.length === 0) return null;

            return (
              <section key={cat.key} className="space-y-2.5">
                <div className="flex items-baseline justify-between px-0.5">
                  <h2 className="text-[13px] font-semibold tracking-[-0.015em] text-[#111111]">
                    {cat.title}
                  </h2>
                  <span className="text-[11.5px] tabular-nums text-neutral-400">
                    {items.length}
                  </span>
                </div>

                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {items.map((goal) => {
                      const trackingType = getEffectiveTrackingType(goal);
                      const progress = getGoalProgress(goal, todayKey);
                      const doneToday = isGoalDoneToday(goal, todayKey);
                      const percent = Math.round(progress.ratio * 100);
                      const quickSteps = getGoalQuickSteps(goal);
                      const loggerOpen = openLogGoalId === goal.id;
                      const isSmallCounter =
                        trackingType === "count" && goal.targetCount <= 20;

                      return (
                        <motion.div
                          key={goal.id}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.97 }}
                          transition={{ type: "spring", stiffness: 440, damping: 34 }}
                          className="k27-card rounded-[22px] p-4"
                        >
                          {/* Top: Ring + Title + Meta */}
                          <div className="flex items-start gap-3">
                            <ProgressRing
                              ratio={goal.status === "completed" ? 1 : progress.ratio}
                              size={44}
                              strokeWidth={2.35}
                              label={
                                trackingType === "habit"
                                  ? doneToday
                                    ? "✓"
                                    : "0%"
                                  : `${percent}%`
                              }
                            />

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <h3
                                  className={cn(
                                    "text-[14.5px] leading-snug font-medium tracking-[-0.015em] text-[#111111]",
                                    goal.status === "completed" && "text-neutral-400 line-through"
                                  )}
                                >
                                  {goal.title}
                                </h3>
                                {goal.tag && (
                                  <span className="shrink-0 whitespace-nowrap rounded-full border border-neutral-200/80 bg-[#FAFAFA] px-2.5 py-0.5 text-[10.5px] font-medium text-neutral-500">
                                    {goal.tag}
                                  </span>
                                )}
                              </div>

                              {goal.note && (
                                <p className="mt-0.5 text-[12.5px] leading-relaxed text-neutral-500">
                                  {goal.note}
                                </p>
                              )}

                              {/* Progress bar + clean formatted numbers */}
                              <div className="mt-3 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11.5px] tabular-nums">
                                  <span className="font-medium text-[#111111]">
                                    {progress.label}
                                  </span>
                                  <span className="inline-flex items-center gap-2 text-neutral-400">
                                    {progress.remainingLabel && trackingType !== "habit" && (
                                      <span>{progress.remainingLabel}</span>
                                    )}
                                    {goal.deadline && (
                                      <span className="inline-flex items-center gap-1">
                                        <Calendar className="h-3 w-3" strokeWidth={1.5} />
                                        {goal.deadline}
                                      </span>
                                    )}
                                  </span>
                                </div>
                                <div className="h-[4px] w-full overflow-hidden rounded-full bg-neutral-100">
                                  <motion.div
                                    initial={false}
                                    animate={{
                                      width: `${goal.status === "completed" ? 100 : percent}%`,
                                    }}
                                    transition={{ type: "spring", stiffness: 280, damping: 30 }}
                                    className="h-full rounded-full bg-[#111111]"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Expandable Smart Progress Calculator (for money, count, percent) */}
                          <AnimatePresence initial={false}>
                            {loggerOpen && trackingType !== "habit" && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                className="overflow-hidden"
                              >
                                <div className="mt-3.5 space-y-2.5 rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-3">
                                  {/* Mode toggle: Add towards vs Set exact total */}
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="inline-flex rounded-full border border-neutral-200/80 bg-white p-0.5">
                                      {(
                                        [
                                          { id: "add", label: "+ Add progress" },
                                          { id: "set", label: "Set total" },
                                        ] as const
                                      ).map((m) => {
                                        const active = logMode === m.id;
                                        return (
                                          <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => {
                                              setLogMode(m.id);
                                              if (m.id === "set") {
                                                setCustomValue(String(goal.currentCount));
                                              } else {
                                                setCustomValue("");
                                              }
                                            }}
                                            style={
                                              active
                                                ? { backgroundColor: "#111111", color: "#FFFFFF" }
                                                : undefined
                                            }
                                            className={cn(
                                              "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                                              active
                                                ? "bg-[#111111] text-white"
                                                : "text-neutral-500 hover:text-[#111111]"
                                            )}
                                          >
                                            {m.label}
                                          </button>
                                        );
                                      })}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setOpenLogGoalId(null)}
                                      aria-label="Close progress calculator"
                                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-200/60 hover:text-[#111111]"
                                    >
                                      <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                                    </button>
                                  </div>

                                  {/* Quick preset increment chips */}
                                  {logMode === "add" && (
                                    <div className="flex flex-wrap gap-1.5">
                                      {quickSteps.map((step) => (
                                        <button
                                          key={step}
                                          type="button"
                                          onClick={() => {
                                            const finished = incrementGoal(goal.id, step);
                                            showToast(
                                              finished
                                                ? "Goal target reached!"
                                                : `Added ${formatGoalAmount(goal, step, true)}`
                                            );
                                          }}
                                          className="cursor-pointer rounded-full border border-neutral-200/90 bg-white px-2.5 py-1 text-[11.5px] font-medium tabular-nums text-[#111111] transition-colors hover:border-[#111111]"
                                        >
                                          +{formatGoalAmount(goal, step, true)}
                                        </button>
                                      ))}
                                      {goal.currentCount > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const dec = quickSteps[0] || 1;
                                            incrementGoal(goal.id, -dec);
                                            showToast(
                                              `Removed ${formatGoalAmount(goal, dec, true)}`,
                                              "default"
                                            );
                                          }}
                                          className="cursor-pointer rounded-full border border-neutral-200/80 bg-white px-2.5 py-1 text-[11.5px] font-medium tabular-nums text-neutral-500 transition-colors hover:border-neutral-300 hover:text-[#111111]"
                                        >
                                          -{formatGoalAmount(goal, quickSteps[0] || 1, true)}
                                        </button>
                                      )}
                                    </div>
                                  )}

                                  {/* Custom amount input */}
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      handleApplyCustom(goal);
                                    }}
                                    className="flex items-center gap-2"
                                  >
                                    <div className="relative flex-1">
                                      {trackingType === "money" && (
                                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[13px] font-medium text-neutral-400">
                                          {goal.currency || "$"}
                                        </span>
                                      )}
                                      <input
                                        type="text"
                                        inputMode="decimal"
                                        value={customValue}
                                        onChange={(e) => setCustomValue(e.target.value)}
                                        placeholder={
                                          logMode === "add"
                                            ? trackingType === "money"
                                              ? "Enter amount made (e.g., 2,500)"
                                              : trackingType === "percent"
                                              ? "Add % (e.g., 15)"
                                              : `Add ${goal.unit || "amount"}...`
                                            : trackingType === "money"
                                            ? "Exact total so far..."
                                            : trackingType === "percent"
                                            ? "Exact % (0-100)"
                                            : "Exact total..."
                                        }
                                        className={cn(
                                          "h-9 w-full rounded-xl border border-neutral-200/90 bg-white pr-3 text-[13px] tabular-nums text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:outline-none",
                                          trackingType === "money" ? "pl-7" : "pl-3"
                                        )}
                                      />
                                    </div>
                                    <SpringButton
                                      type="submit"
                                      size="xs"
                                      disabled={
                                        customValue.trim() === "" ||
                                        (logMode === "add" && parseNumericInput(customValue) <= 0)
                                      }
                                    >
                                      {logMode === "add" ? "Add" : "Save"}
                                    </SpringButton>
                                  </form>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Spacious bottom action bar — zero wrapping */}
                          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-neutral-100 pt-3">
                            <div className="flex items-center gap-2">
                              {goal.status === "active" && trackingType === "habit" && (
                                <SpringButton
                                  variant={doneToday ? "primary" : "secondary"}
                                  size="xs"
                                  onClick={() => {
                                    const done = toggleDailyGoal(goal.id, todayKey);
                                    showToast(done ? "Kept today" : "Unchecked", "success");
                                  }}
                                >
                                  <Check className="h-3.5 w-3.5" strokeWidth={1.9} />
                                  {doneToday ? "Done today" : "Check in"}
                                </SpringButton>
                              )}

                              {goal.status === "active" && trackingType !== "habit" && (
                                <div className="inline-flex items-center gap-1.5">
                                  {isSmallCounter && (
                                    <>
                                      <SpringButton
                                        variant="secondary"
                                        size="icon"
                                        onClick={() => incrementGoal(goal.id, -1)}
                                        aria-label="Decrease progress"
                                        className="h-7.5 w-7.5 rounded-full"
                                      >
                                        <Minus className="h-3.5 w-3.5" strokeWidth={1.7} />
                                      </SpringButton>
                                      <SpringButton
                                        variant="primary"
                                        size="xs"
                                        onClick={() => {
                                          const finished = incrementGoal(goal.id, 1);
                                          showToast(
                                            finished ? "Goal completed" : "Progress updated"
                                          );
                                        }}
                                      >
                                        <Plus className="h-3.5 w-3.5" strokeWidth={1.85} />
                                        +1
                                      </SpringButton>
                                    </>
                                  )}
                                  <SpringButton
                                    variant={isSmallCounter ? "secondary" : "primary"}
                                    size="xs"
                                    onClick={() => openLoggerFor(goal)}
                                  >
                                    <Calculator className="h-3.5 w-3.5" strokeWidth={1.7} />
                                    {loggerOpen
                                      ? "Hide"
                                      : trackingType === "money"
                                      ? "Log amount"
                                      : trackingType === "percent"
                                      ? "Update %"
                                      : isSmallCounter
                                      ? "Custom"
                                      : "Log progress"}
                                  </SpringButton>
                                </div>
                              )}

                              {goal.status !== "active" && (
                                <SpringButton
                                  variant="secondary"
                                  size="xs"
                                  onClick={() => {
                                    setGoalStatus(goal.id, "active");
                                    showToast("Goal restored");
                                  }}
                                >
                                  <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
                                  Restore
                                </SpringButton>
                              )}
                            </div>

                            {/* Quiet right icon actions */}
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditGoal(goal)}
                                aria-label="Edit goal"
                                title="Edit"
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                              >
                                <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>

                              {goal.status === "active" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGoalStatus(goal.id, "archived");
                                    showToast("Goal archived", "default");
                                  }}
                                  aria-label="Archive goal"
                                  title="Archive"
                                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                                >
                                  <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setGoalToDelete(goal)}
                                aria-label="Delete goal"
                                title="Delete"
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(goalToDelete)}
        title="Delete this goal?"
        description={`"${goalToDelete?.title ?? ""}" and its check-in history will be permanently removed.`}
        confirmLabel="Delete goal"
        onCancel={() => setGoalToDelete(null)}
        onConfirm={() => {
          if (!goalToDelete) return;
          deleteGoal(goalToDelete.id);
          setGoalToDelete(null);
          showToast("Goal deleted", "default");
        }}
      />
    </div>
  );
}
