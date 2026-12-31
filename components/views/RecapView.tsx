"use client";

import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Check,
  Copy,
  Flame,
  Mic,
  Sparkles,
  Target,
} from "lucide-react";
import { FlipCard } from "@/components/ui/FlipCard";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { SpringButton } from "@/components/ui/SpringButton";
import { useKeep27Store } from "@/lib/useKeep27Store";
import { useToast } from "@/components/ui/ToastProvider";
import type { MoodLevel } from "@/lib/types";
import { cn, formatDuration, getOffsetDateKey } from "@/lib/utils";

type RecapPeriod = "week" | "month" | "all";

const PERIOD_LABELS: Array<{ id: RecapPeriod; label: string; title: string }> = [
  { id: "week", label: "7 Days", title: "Weekly Recap" },
  { id: "month", label: "30 Days", title: "Monthly Recap" },
  { id: "all", label: "All Time", title: "All-Time Keeps" },
];

const MOOD_TITLES: Record<MoodLevel, string> = {
  calm: "Calm",
  focused: "Focused",
  energized: "Bright",
  reflective: "Quiet",
  tired: "Low",
};

export function RecapView() {
  const { state, streak } = useKeep27Store();
  const { showToast } = useToast();
  const [period, setPeriod] = useState<RecapPeriod>("week");
  const [copied, setCopied] = useState(false);

  const cutoffDateKey = useMemo(() => {
    if (period === "week") return getOffsetDateKey(6);
    if (period === "month") return getOffsetDateKey(29);
    return "0000-00-00";
  }, [period]);

  const recap = useMemo(() => {
    const entries = state.entries.filter((e) => e.dateKey >= cutoffDateKey);
    const voices = state.voiceNotes.filter((v) => v.dateKey >= cutoffDateKey);

    const wins = entries.flatMap((e) =>
      e.wins.map((w) => ({ ...w, dateKey: e.dateKey }))
    );

    const moodCounts: Record<string, number> = {};
    let energySum = 0;
    let energyCount = 0;
    const tagCounts: Record<string, number> = {};

    for (const e of entries) {
      if (e.mood) {
        moodCounts[e.mood] = (moodCounts[e.mood] || 0) + 1;
      }
      if (e.energy) {
        energySum += e.energy;
        energyCount += 1;
      }
      for (const t of e.tags) {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      }
    }

    const sortedMoods = Object.entries(moodCounts).sort((a, b) => b[1] - a[1]);
    const dominantMood = sortedMoods[0]?.[0] as MoodLevel | undefined;

    const sortedTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);

    const totalVoiceSec = voices.reduce((acc, v) => acc + v.durationSec, 0);

    const activeGoals = state.goals.filter((g) => g.status !== "archived");
    const completedGoals = state.goals.filter((g) => g.status === "completed").length;
    const goalCheckinsInPeriod = activeGoals.reduce(
      (acc, g) => acc + g.completedDates.filter((d) => d >= cutoffDateKey).length,
      0
    );

    const avgEnergy = energyCount > 0 ? energySum / energyCount : 0;
    const energyLabel =
      avgEnergy >= 2.5 ? "High" : avgEnergy >= 1.6 ? "Steady" : avgEnergy > 0 ? "Gentle" : "—";

    const goalRatio =
      activeGoals.length > 0
        ? Math.min(
            1,
            activeGoals.reduce((acc, g) => {
              if (g.status === "completed") return acc + 1;
              if (g.frequency === "daily") {
                const days = period === "week" ? 7 : period === "month" ? 30 : 7;
                const count = g.completedDates.filter((d) => d >= cutoffDateKey).length;
                return acc + Math.min(1, count / Math.min(days, Math.max(1, entries.length)));
              }
              return acc + Math.min(1, g.currentCount / Math.max(1, g.targetCount));
            }, 0) / activeGoals.length
          )
        : 0;

    return {
      entriesCount: entries.length,
      wins,
      voicesCount: voices.length,
      totalVoiceSec,
      dominantMood,
      sortedMoods,
      sortedTags,
      avgEnergyLabel: energyLabel,
      completedGoals,
      goalCheckinsInPeriod,
      goalRatio,
    };
  }, [state.entries, state.goals, state.voiceNotes, cutoffDateKey, period]);

  const currentPeriodMeta = PERIOD_LABELS.find((p) => p.id === period) ?? PERIOD_LABELS[0];

  const handleCopyRecap = async () => {
    const lines = [
      `keep27 · ${currentPeriodMeta.title}`,
      `${recap.wins.length} wins kept · ${recap.entriesCount} days logged · ${streak}d streak`,
      recap.voicesCount > 0
        ? `${recap.voicesCount} voice reflections (${formatDuration(recap.totalVoiceSec)})`
        : null,
      recap.dominantMood
        ? `Tone: ${MOOD_TITLES[recap.dominantMood]} · Energy: ${recap.avgEnergyLabel}`
        : null,
      recap.wins.length > 0
        ? `\nHighlights:\n${recap.wins
            .slice(0, 3)
            .map((w) => `• ${w.text}`)
            .join("\n")}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      showToast("Recap copied to clipboard");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast("Unable to copy right now", "error");
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400">
            Flip cards
          </p>
          <h1 className="mt-0.5 text-[24px] font-semibold tracking-[-0.025em] text-[#111111]">
            Recap
          </h1>
        </div>

        <SpringButton
          variant="secondary"
          size="sm"
          onClick={handleCopyRecap}
          statusKey={copied ? "copied" : "copy"}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              Share
            </>
          )}
        </SpringButton>
      </header>

      {/* Period segmented pill switcher */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-neutral-200/80 bg-neutral-100/75 p-1">
        {PERIOD_LABELS.map((item) => {
          const active = period === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={cn(
                "relative rounded-xl py-2 text-[12.5px] font-medium transition-colors",
                active ? "text-[#111111]" : "text-neutral-500 hover:text-neutral-800"
              )}
            >
              {active && (
                <motion.span
                  layoutId="recap-period-pill"
                  transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  className="absolute inset-0 rounded-xl border border-neutral-200/70 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Flip Card 1: Wins & Days Kept */}
      <FlipCard
        minHeight="min-h-[225px]"
        frontHint="Tap for highlights"
        backHint="Back to summary"
        ariaLabel="Wins and streak recap flip card"
        front={
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                <Sparkles className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                {currentPeriodMeta.title}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200/80 bg-[#FAFAFA] px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums text-[#111111]">
                <Flame className="h-3 w-3" strokeWidth={1.7} />
                {streak}d streak
              </span>
            </div>

            <div className="my-4">
              <p className="text-[44px] leading-none font-semibold tracking-[-0.04em] tabular-nums text-[#111111]">
                {recap.wins.length}
                <span className="ml-2 text-[18px] font-medium tracking-[-0.02em] text-neutral-400">
                  {recap.wins.length === 1 ? "win kept" : "wins kept"}
                </span>
              </p>
              <p className="mt-2 text-[13px] text-neutral-500">
                Across{" "}
                <span className="font-medium tabular-nums text-[#111111]">
                  {recap.entriesCount}
                </span>{" "}
                {recap.entriesCount === 1 ? "journaled day" : "journaled days"} and{" "}
                <span className="font-medium tabular-nums text-[#111111]">
                  {recap.goalCheckinsInPeriod}
                </span>{" "}
                goal check-ins.
              </p>
            </div>
          </div>
        }
        back={
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                Top Highlights
              </span>
              <span className="text-[11.5px] tabular-nums text-neutral-400">
                {recap.wins.length} total
              </span>
            </div>

            {recap.wins.length > 0 ? (
              <ul className="mt-3 space-y-2.5">
                {recap.wins.slice(0, 3).map((w) => (
                  <li key={w.id} className="flex items-start gap-2.5 text-[13px] leading-snug text-neutral-100">
                    <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                    <span className="line-clamp-2">{w.text}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="my-6 text-[13px] text-neutral-400">
                Log wins on the Today screen to populate your highlight reel.
              </p>
            )}
          </div>
        }
      />

      {/* Flip Card 2: Goals & Voice Reflections */}
      <FlipCard
        minHeight="min-h-[205px]"
        frontHint="Tap for tags"
        backHint="Back to rhythm"
        ariaLabel="Goals and voice reflections recap flip card"
        front={
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                <Target className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                Rhythm &amp; Voice
              </span>
              <span className="inline-flex items-center gap-1 text-[11.5px] tabular-nums text-neutral-500">
                <Mic className="h-3 w-3" strokeWidth={1.6} />
                {recap.voicesCount} clips · {formatDuration(recap.totalVoiceSec)}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-4">
              <ProgressRing
                ratio={recap.goalRatio}
                size={68}
                strokeWidth={3.2}
                label={`${Math.round(recap.goalRatio * 100)}%`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#111111]">
                  Goal completion rhythm
                </p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500">
                  <span className="font-medium tabular-nums text-[#111111]">
                    {recap.goalCheckinsInPeriod}
                  </span>{" "}
                  check-ins recorded ·{" "}
                  <span className="font-medium tabular-nums text-[#111111]">
                    {recap.completedGoals}
                  </span>{" "}
                  completed goals.
                </p>
              </div>
            </div>
          </div>
        }
        back={
          <div className="flex h-full flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
              Where Your Energy Went
            </span>

            {recap.sortedTags.length > 0 ? (
              <div className="mt-3 space-y-2.5">
                {recap.sortedTags.slice(0, 4).map(([tag, count]) => {
                  const pct = Math.round((count / Math.max(1, recap.entriesCount)) * 100);
                  return (
                    <div key={tag} className="space-y-1">
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="font-medium text-white">#{tag}</span>
                        <span className="tabular-nums text-neutral-400">
                          {count} {count === 1 ? "day" : "days"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                        <div
                          style={{ width: `${Math.min(100, pct)}%` }}
                          className="h-full rounded-full bg-white"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="my-5 text-[13px] text-neutral-400">
                Add tags to your journal entries to see where your attention goes.
              </p>
            )}
          </div>
        }
      />

      {/* Flip Card 3: Mood & Energy Pattern */}
      <FlipCard
        minHeight="min-h-[185px]"
        darkBack={false}
        frontHint="Tap for breakdown"
        backHint="Back to tone"
        ariaLabel="Mood and energy recap flip card"
        front={
          <div className="flex h-full flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
              Emotional Weather
            </span>
            <div className="mt-3 flex items-baseline justify-between gap-3">
              <div>
                <p className="text-[28px] font-semibold tracking-[-0.03em] text-[#111111]">
                  {recap.dominantMood ? MOOD_TITLES[recap.dominantMood] : "Uncharted"}
                </p>
                <p className="mt-0.5 text-[12.5px] text-neutral-500">
                  Most frequent tone · Energy:{" "}
                  <span className="font-medium text-[#111111]">{recap.avgEnergyLabel}</span>
                </p>
              </div>
            </div>
          </div>
        }
        back={
          <div className="flex h-full flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
              Mood Distribution
            </span>
            {recap.sortedMoods.length > 0 ? (
              <div className="mt-3 space-y-2">
                {recap.sortedMoods.map(([mood, count]) => {
                  const pct = Math.round((count / Math.max(1, recap.entriesCount)) * 100);
                  return (
                    <div key={mood} className="flex items-center gap-3 text-[12.5px]">
                      <span className="w-16 font-medium text-[#111111]">
                        {MOOD_TITLES[mood as MoodLevel] || mood}
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200/80">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full rounded-full bg-[#111111]"
                        />
                      </div>
                      <span className="w-8 text-right tabular-nums text-neutral-500">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="my-4 text-[12.5px] text-neutral-500">
                Tap a tone on your Today screen to build your mood history.
              </p>
            )}
          </div>
        }
      />
    </div>
  );
}
