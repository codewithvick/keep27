"use client";

import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Check, Copy, Flame, Mic, Sparkles, Target } from "lucide-react";
import { CornerFanDeck, type CornerFanItem } from "@/components/ui/CornerFanDeck";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { SpringButton } from "@/components/ui/SpringButton";
import { useKeep27Store } from "@/lib/useKeep27Store";
import { useToast } from "@/components/ui/ToastProvider";
import type { MoodLevel } from "@/lib/types";
import { cn, formatDuration, getOffsetDateKey } from "@/lib/utils";

type RecapPeriod = "week" | "month" | "all";

const PERIOD_LABELS: Array<{ id: RecapPeriod; label: string; title: string }> = [
  { id: "week", label: "7 Days", title: "This Week" },
  { id: "month", label: "30 Days", title: "This Month" },
  { id: "all", label: "All Time", title: "All Time" },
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
      if (e.mood) moodCounts[e.mood] = (moodCounts[e.mood] || 0) + 1;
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
                const denom = Math.max(1, Math.min(period === "week" ? 7 : 30, entries.length || 1));
                const count = g.completedDates.filter((d) => d >= cutoffDateKey).length;
                return acc + Math.min(1, count / denom);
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
        ? `${recap.voicesCount} voice notes (${formatDuration(recap.totalVoiceSec)})`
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
      showToast("Recap copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast("Unable to copy right now", "error");
    }
  };

  const fanCards: CornerFanItem[] = [
    {
      id: "summary",
      label: "Summary",
      theme: "dark",
      content: (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
              <Sparkles className="h-3.5 w-3.5 text-white" strokeWidth={1.6} />
              {currentPeriodMeta.title}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-white">
              <Flame className="h-3 w-3" strokeWidth={1.7} />
              {streak}d streak
            </span>
          </div>

          <div className="my-4">
            <p className="text-[48px] leading-none font-semibold tracking-[-0.04em] tabular-nums text-white">
              {recap.wins.length}
            </p>
            <p className="mt-1.5 text-[15px] font-medium text-neutral-300">
              {recap.wins.length === 1 ? "win kept" : "wins kept"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3.5">
            <div>
              <p className="text-[18px] font-semibold tabular-nums text-white">
                {recap.entriesCount}
              </p>
              <p className="text-[11px] text-neutral-400">Days logged</p>
            </div>
            <div>
              <p className="text-[18px] font-semibold tabular-nums text-white">
                {recap.goalCheckinsInPeriod}
              </p>
              <p className="text-[11px] text-neutral-400">Goal check-ins</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "highlights",
      label: "Highlights",
      theme: "light",
      content: (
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
            <ul className="mt-4 space-y-3">
              {recap.wins.slice(0, 4).map((w) => (
                <li
                  key={w.id}
                  className="flex items-start gap-2.5 text-[13.5px] leading-snug text-[#111111]"
                >
                  <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#111111]" />
                  <span className="line-clamp-2">{w.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="my-auto py-6">
              <p className="text-[15px] font-medium text-[#111111]">Your keepsake starts here</p>
              <p className="mt-1 text-[13px] leading-relaxed text-neutral-500">
                Log a small win on your Home page and your favorite moments will collect here.
              </p>
            </div>
          )}
        </div>
      ),
    },
    {
      id: "rhythm",
      label: "Voice & Goals",
      theme: "stone",
      content: (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-500">
              <Target className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
              Rhythm &amp; Voice
            </span>
            <span className="inline-flex items-center gap-1 text-[11.5px] tabular-nums text-neutral-500">
              <Mic className="h-3 w-3" strokeWidth={1.6} />
              {recap.voicesCount} clips
            </span>
          </div>

          <div className="my-auto flex items-center gap-4 py-4">
            <ProgressRing
              ratio={recap.goalRatio}
              size={72}
              strokeWidth={3.2}
              label={`${Math.round(recap.goalRatio * 100)}%`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#111111]">
                {recap.completedGoals > 0
                  ? `${recap.completedGoals} goals finished`
                  : "Steady progress"}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500">
                {recap.voicesCount > 0
                  ? `${formatDuration(recap.totalVoiceSec)} of spoken reflections saved.`
                  : "Record a voice reflection anytime to hear your week back."}
              </p>
            </div>
          </div>

          <div className="border-t border-neutral-200/80 pt-3 text-[12px] text-neutral-500">
            {recap.sortedTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {recap.sortedTags.slice(0, 3).map(([tag, count]) => (
                  <span
                    key={tag}
                    className="rounded-full border border-neutral-200/90 bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#111111]"
                  >
                    #{tag} · {count}
                  </span>
                ))}
              </div>
            ) : (
              <span>Add tags to entries to see where your energy goes.</span>
            )}
          </div>
        </div>
      ),
    },
    {
      id: "mood",
      label: "Mood",
      theme: "ivory",
      content: (
        <div className="flex h-full flex-col justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
            Emotional Weather
          </span>

          <div className="mt-3">
            <p className="text-[30px] font-semibold tracking-[-0.03em] text-[#111111]">
              {recap.dominantMood ? MOOD_TITLES[recap.dominantMood] : "Uncharted"}
            </p>
            <p className="mt-0.5 text-[12.5px] text-neutral-500">
              Average energy:{" "}
              <span className="font-medium text-[#111111]">{recap.avgEnergyLabel}</span>
            </p>
          </div>

          <div className="mt-4 space-y-2 border-t border-stone-200/80 pt-3">
            {recap.sortedMoods.length > 0 ? (
              recap.sortedMoods.slice(0, 3).map(([mood, count]) => {
                const pct = Math.round((count / Math.max(1, recap.entriesCount)) * 100);
                return (
                  <div key={mood} className="flex items-center gap-2.5 text-[12px]">
                    <span className="w-15 font-medium text-[#111111]">
                      {MOOD_TITLES[mood as MoodLevel] || mood}
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200/80">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-full bg-[#111111]"
                      />
                    </div>
                    <span className="w-8 text-right tabular-nums text-neutral-500">{pct}%</span>
                  </div>
                );
              })
            ) : (
              <p className="text-[12.5px] text-neutral-500">
                Tap a tone on your Home screen to track how your days feel.
              </p>
            )}
          </div>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3 pt-1">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400">
            Look back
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
      <div className="grid grid-cols-3 gap-1 rounded-full border border-neutral-200/80 bg-neutral-100/80 p-1">
        {PERIOD_LABELS.map((item) => {
          const active = period === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={cn(
                "relative cursor-pointer rounded-full py-1.5 text-[12.5px] font-medium transition-colors",
                active ? "text-[#111111]" : "text-neutral-500 hover:text-neutral-800"
              )}
            >
              {active && (
                <motion.span
                  layoutId="recap-period-pill"
                  transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  className="absolute inset-0 rounded-full border border-neutral-200/70 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* amicro.dev Corner Fan Interactive Recap Stack */}
      <CornerFanDeck items={fanCards} />

      <p className="text-center text-[12px] text-neutral-400">
        Tap any card in the fan to bring it forward, or tap the front card to stack.
      </p>
    </div>
  );
}
