"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Archive,
  Calendar,
  Check,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Target,
  Trash2,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { SpringButton } from "@/components/ui/SpringButton";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import { useKeep27Store } from "@/lib/useKeep27Store";
import { useToast } from "@/components/ui/ToastProvider";
import type { Goal, GoalCategory, GoalStatus } from "@/lib/types";
import { cn, getGoalProgress, isGoalDoneToday } from "@/lib/utils";

interface GoalsViewProps {
  onNewGoal: () => void;
  onEditGoal: (goal: Goal) => void;
}

const CATEGORY_META: Array<{ key: GoalCategory; title: string; subtitle: string }> = [
  { key: "daily", title: "Daily Habits", subtitle: "Repeatable anchors kept every day" },
  { key: "weekly", title: "Weekly Targets", subtitle: "Cadence-based rhythms" },
  { key: "milestone", title: "Long-Term Milestones", subtitle: "Measured progress over time" },
];

export function GoalsView({ onNewGoal, onEditGoal }: GoalsViewProps) {
  const {
    state,
    todayKey,
    toggleDailyGoal,
    incrementGoal,
    setGoalStatus,
    deleteGoal,
  } = useKeep27Store();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<GoalStatus | "all">("active");
  const [goalToDelete, setGoalToDelete] = useState<Goal | null>(null);

  const statusOptions: Array<{ value: GoalStatus | "all"; label: string }> = [
    { value: "active", label: "Active" },
    { value: "completed", label: "Completed" },
    { value: "archived", label: "Archived" },
    { value: "all", label: "All goals" },
  ];

  const visibleGoals = useMemo(() => {
    if (statusFilter === "all") return state.goals;
    return state.goals.filter((g) => g.status === statusFilter);
  }, [state.goals, statusFilter]);

  const activeCount = state.goals.filter((g) => g.status === "active").length;
  const completedCount = state.goals.filter((g) => g.status === "completed").length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400">
            Setter &amp; Keeper
          </p>
          <h1 className="mt-0.5 text-[24px] font-semibold tracking-[-0.025em] text-[#111111]">
            Goals
          </h1>
        </div>
        <SpringButton size="sm" onClick={onNewGoal}>
          <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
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
          {activeCount} active · {completedCount} completed
        </span>
      </div>

      {visibleGoals.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-200 bg-white px-6 py-12 text-center">
          <Target className="h-6 w-6 text-neutral-300" strokeWidth={1.5} />
          <p className="mt-3 text-[14px] font-medium text-[#111111]">
            No {statusFilter === "all" ? "" : statusFilter} goals
          </p>
          <p className="mt-1 text-[12.5px] text-neutral-500">
            Keep a short list of intentions you can actually show up for.
          </p>
          <SpringButton size="sm" className="mt-4" onClick={onNewGoal}>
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

                <div className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {items.map((goal) => {
                      const progress = getGoalProgress(goal, todayKey);
                      const doneToday = isGoalDoneToday(goal, todayKey);
                      const percent = Math.round(progress.ratio * 100);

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
                          <div className="flex items-start gap-3">
                            <ProgressRing
                              ratio={goal.status === "completed" ? 1 : progress.ratio}
                              size={42}
                              strokeWidth={2.25}
                              label={
                                goal.frequency === "daily"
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
                                    "text-[14px] font-medium tracking-[-0.01em] text-[#111111]",
                                    goal.status === "completed" && "text-neutral-400 line-through"
                                  )}
                                >
                                  {goal.title}
                                </h3>
                                {goal.tag && (
                                  <span className="shrink-0 rounded-full border border-neutral-200/70 bg-[#FAFAFA] px-2 py-0.5 text-[10.5px] font-medium text-neutral-500">
                                    {goal.tag}
                                  </span>
                                )}
                              </div>

                              {goal.note && (
                                <p className="mt-0.5 text-[12.5px] text-neutral-500">
                                  {goal.note}
                                </p>
                              )}

                              {/* Minimal hairline progress bar */}
                              <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-neutral-100">
                                <motion.div
                                  initial={false}
                                  animate={{
                                    width: `${goal.status === "completed" ? 100 : percent}%`,
                                  }}
                                  transition={{ type: "spring", stiffness: 280, damping: 30 }}
                                  className="h-full rounded-full bg-[#111111]"
                                />
                              </div>

                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-[11.5px] tabular-nums text-neutral-400">
                                  <span>{progress.label}</span>
                                  {goal.deadline && (
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="h-3 w-3" strokeWidth={1.5} />
                                      {goal.deadline}
                                    </span>
                                  )}
                                </div>

                                {/* Tactile controls */}
                                <div className="flex items-center gap-1">
                                  {goal.status === "active" && goal.frequency === "daily" && (
                                    <motion.button
                                      type="button"
                                      whileTap={{ scale: 0.94 }}
                                      onClick={() => {
                                        const done = toggleDailyGoal(goal.id, todayKey);
                                        showToast(done ? "Kept today" : "Unchecked", "success");
                                      }}
                                      className={cn(
                                        "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11.5px] font-medium transition-colors",
                                        doneToday
                                          ? "border-[#111111] bg-[#111111] text-[#FAFAFA]"
                                          : "border-neutral-200/80 bg-white text-[#111111] hover:bg-neutral-50"
                                      )}
                                    >
                                      <Check className="h-3 w-3" strokeWidth={1.9} />
                                      {doneToday ? "Done" : "Check in"}
                                    </motion.button>
                                  )}

                                  {goal.status === "active" && goal.frequency !== "daily" && (
                                    <div className="inline-flex items-center gap-1 rounded-full border border-neutral-200/80 bg-[#FAFAFA] p-0.5">
                                      <motion.button
                                        type="button"
                                        whileTap={{ scale: 0.9 }}
                                        onClick={() => incrementGoal(goal.id, -1)}
                                        aria-label="Decrease progress"
                                        className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-500 hover:bg-white hover:text-[#111111]"
                                      >
                                        <Minus className="h-3 w-3" strokeWidth={1.6} />
                                      </motion.button>
                                      <motion.button
                                        type="button"
                                        whileTap={{ scale: 0.9 }}
                                        onClick={() => {
                                          const finished = incrementGoal(goal.id, 1);
                                          showToast(
                                            finished ? "Goal completed" : "Progress updated"
                                          );
                                        }}
                                        aria-label="Increase progress"
                                        className="flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-white hover:bg-neutral-800"
                                      >
                                        <Plus className="h-3 w-3" strokeWidth={1.8} />
                                      </motion.button>
                                    </div>
                                  )}

                                  {goal.status === "active" ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setGoalStatus(goal.id, "completed");
                                          showToast("Goal completed");
                                        }}
                                        aria-label="Mark completed"
                                        title="Mark completed"
                                        className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                                      >
                                        <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setGoalStatus(goal.id, "archived");
                                          showToast("Goal archived", "default");
                                        }}
                                        aria-label="Archive goal"
                                        title="Archive"
                                        className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                                      >
                                        <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setGoalStatus(goal.id, "active");
                                        showToast("Goal restored");
                                      }}
                                      aria-label="Restore goal"
                                      title="Restore"
                                      className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => onEditGoal(goal)}
                                    aria-label="Edit goal"
                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setGoalToDelete(goal)}
                                    aria-label="Delete goal"
                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  </button>
                                </div>
                              </div>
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
