"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Cake,
  Crown,
  Flame,
  Mic,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { AnimatedCheckbox } from "@/components/ui/AnimatedCheckbox";
import { FlipCard } from "@/components/ui/FlipCard";
import { MoodSelector } from "@/components/ui/MoodSelector";
import { SpringButton } from "@/components/ui/SpringButton";
import { AudioNotePlayer } from "@/components/audio/AudioNotePlayer";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import { useKeep27Store } from "@/lib/useKeep27Store";
import { useToast } from "@/components/ui/ToastProvider";
import type { AppTab, VoiceNote } from "@/lib/types";
import {
  MAX_DAILY_VOICE_NOTES,
  PRO_DAILY_VOICE_NOTES,
  cn,
  formatDuration,
  formatHeaderDate,
  formatTime,
  getBirthdayInfo,
  getDiceBearUrl,
  getEffectiveTrackingType,
  getGoalProgress,
  getGreeting,
  getPromptForDate,
  isGoalDoneToday,
} from "@/lib/utils";

interface TodayViewProps {
  winInputRef?: React.RefObject<HTMLInputElement | null>;
  onNavigate: (tab: AppTab) => void;
  onOpenVoiceSheet: () => void;
  onOpenJournalSheet: () => void;
  onOpenGoalSheet: () => void;
  onOpenUpgrade?: () => void;
}

export function TodayView({
  winInputRef,
  onNavigate,
  onOpenVoiceSheet,
  onOpenJournalSheet,
  onOpenGoalSheet,
  onOpenUpgrade,
}: TodayViewProps) {
  const {
    state,
    todayKey,
    todayEntry,
    streak,
    addWin,
    deleteWin,
    toggleDailyGoal,
    setTodayMood,
    setTodayEnergy,
    updateVoiceNoteTranscript,
    deleteVoiceNote,
    getVoiceNoteBlob,
  } = useKeep27Store();
  const { showToast } = useToast();

  const [winText, setWinText] = useState("");
  const [winToDelete, setWinToDelete] = useState<{ id: string; text: string } | null>(null);
  const [voiceToDelete, setVoiceToDelete] = useState<VoiceNote | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const localInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = winInputRef ?? localInputRef;

  // Keep greeting ("Good morning" / "Good afternoon" / "Good evening") and header date live
  useEffect(() => {
    const syncClock = () => setNow(new Date());
    syncClock();
    const interval = window.setInterval(syncClock, 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") syncClock();
    };
    window.addEventListener("focus", syncClock);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncClock);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Keep active goals plus any goal completed today so checking off a milestone doesn't vanish immediately
  const todayGoals = state.goals.filter(
    (g) => g.status === "active" || (g.status === "completed" && g.completedDates.includes(todayKey))
  );
  const todayWins = todayEntry?.wins ?? [];
  const todayVoices = state.voiceNotes.filter((vn) => vn.dateKey === todayKey);
  const isPro = state.profile.plan === "pro";
  const dailyVoiceCap = isPro ? PRO_DAILY_VOICE_NOTES : MAX_DAILY_VOICE_NOTES;
  const voiceLimitReached = todayVoices.length >= dailyVoiceCap;
  const todayVoiceSeconds = todayVoices.reduce((acc, v) => acc + v.durationSec, 0);
  const completedTodayCount = todayGoals.filter((g) => isGoalDoneToday(g, todayKey)).length;
  const activePrompt = todayEntry?.prompt || getPromptForDate(todayKey);
  const birthday = getBirthdayInfo(state.profile.birthDate);

  const handleAddWin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!winText.trim()) return;
    addWin(winText, todayKey);
    setWinText("");
    showToast("Win logged");
  };

  const handleToggleGoal = (goalId: string) => {
    const nowDone = toggleDailyGoal(goalId, todayKey);
    if (nowDone) {
      showToast("Goal checked off");
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between pt-1">
        <BrandMark size={28} />
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => onNavigate("recap")}
            className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white px-3 text-[12px] font-medium tabular-nums text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-neutral-300"
            title="Open Recap"
          >
            <Flame className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.65} />
            <span>{streak}d</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => onNavigate("settings")}
            aria-label={isPro ? "Open keep27 Pro profile and settings" : "Open profile and settings"}
            title={isPro ? "keep27 Pro member" : "Profile & Settings"}
            className={cn(
              "relative h-8.5 w-8.5 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20",
              isPro && "ring-[1.75px] ring-[#111111] ring-offset-[2px] ring-offset-[#FAFAFA]"
            )}
          >
            <span className="block h-full w-full overflow-hidden rounded-full border border-neutral-200/90 bg-[#F4F4F5] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <img
                src={getDiceBearUrl(state.profile.avatarSeed)}
                alt={`${state.profile.name} avatar`}
                className="h-full w-full object-cover"
              />
            </span>
            {isPro && (
              <span
                aria-label="Pro member"
                style={{ backgroundColor: "#111111", color: "#FAFAFA" }}
                className="absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-[#FAFAFA] bg-[#111111] text-white shadow-[0_2px_6px_rgba(17,17,17,0.28)]"
              >
                <Crown className="h-2.5 w-2.5" strokeWidth={2.2} />
              </span>
            )}
          </motion.button>
        </div>
      </header>

      {/* Greeting & date */}
      <section className="pt-1 pb-0.5">
        <p
          suppressHydrationWarning
          className="text-[11.5px] font-medium uppercase tracking-[0.07em] text-neutral-400"
        >
          {formatHeaderDate(now)}
        </p>
        <h1
          suppressHydrationWarning
          className="mt-1 text-[25px] font-semibold tracking-[-0.03em] text-[#111111]"
        >
          {getGreeting(now)}, {state.profile.name || "friend"}
        </h1>
      </section>

      {/* Birthday celebration card when today matches profile.birthDate */}
      {birthday.valid && birthday.isToday && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="k27-dot-grid-dark rounded-[24px] border border-neutral-800 bg-[#111111] p-5 text-[#FAFAFA] shadow-[0_14px_34px_-12px_rgba(17,17,17,0.38)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white">
                <Cake className="h-3 w-3" strokeWidth={1.7} />
                {birthday.turningAge ? `Chapter ${birthday.turningAge}` : "Happy Birthday"}
              </span>
              <h2 className="mt-2.5 text-[20px] font-semibold tracking-[-0.025em] text-white">
                Happy Birthday, {state.profile.name}!
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-neutral-300">
                Take a quiet moment today to leave a written note or voice message for your
                future self.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <SpringButton
              variant="secondary"
              size="xs"
              onClick={onOpenVoiceSheet}
              className="border-white/20 bg-white text-[#111111] hover:bg-neutral-100"
            >
              <Mic className="h-3.5 w-3.5" strokeWidth={1.7} />
              Record birthday note
            </SpringButton>
            <SpringButton
              variant="ghost"
              size="xs"
              onClick={onOpenJournalSheet}
              className="text-neutral-300 hover:bg-white/10 hover:text-white"
            >
              Write reflection
            </SpringButton>
          </div>
        </motion.section>
      )}

      {/* Interactive Daily Reflection ↔ Today so far Flip Card */}
      <FlipCard
        minHeight="min-h-[180px]"
        frontHint="Today so far"
        backHint="Daily prompt"
        ariaLabel="Flip between daily reflection prompt and today's summary"
        front={
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-neutral-400">
                <BookOpen className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                Daily reflection
              </span>
              <SpringButton
                variant="soft"
                size="xs"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenJournalSheet();
                }}
              >
                {todayEntry?.reflection ? "Edit note" : "Write"}
              </SpringButton>
            </div>
            <p className="mt-3 text-[16px] leading-snug font-medium tracking-[-0.02em] text-[#111111]">
              &ldquo;{activePrompt}&rdquo;
            </p>
          </div>
        }
        back={
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-neutral-400">
                Today so far
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate("recap");
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-medium text-neutral-300 hover:text-white"
              >
                Full recap
                <ArrowRight className="h-3 w-3" strokeWidth={1.7} />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-2.5">
                <p className="text-[20px] font-semibold tabular-nums text-white">
                  {todayWins.length}
                </p>
                <p className="text-[10.5px] text-neutral-400">Wins</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-2.5">
                <p className="text-[20px] font-semibold tabular-nums text-white">
                  {completedTodayCount}/{todayGoals.length}
                </p>
                <p className="text-[10.5px] text-neutral-400">Goals</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-2.5">
                <p className="text-[20px] font-semibold tabular-nums text-white">
                  {todayVoices.length > 0 ? formatDuration(todayVoiceSeconds) : "0:00"}
                </p>
                <p className="text-[10.5px] text-neutral-400">Voice</p>
              </div>
            </div>
          </div>
        }
      />

      {/* Today's Wins quick-capture card */}
      <section className="k27-card rounded-[22px] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#111111]" strokeWidth={1.5} />
            <h2 className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#111111]">
              Today&apos;s Wins
            </h2>
          </div>
          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-neutral-500">
            {todayWins.length} kept
          </span>
        </div>

        <form onSubmit={handleAddWin} className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={winText}
            onChange={(e) => setWinText(e.target.value)}
            placeholder="Log an achievement in one line..."
            className="h-10 flex-1 rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[13.5px] text-[#111111] placeholder:text-neutral-400 transition-colors focus:border-[#111111] focus:bg-white focus:outline-none"
          />
          <SpringButton
            type="submit"
            size="icon"
            disabled={!winText.trim()}
            aria-label="Add win"
            className="h-10 w-10 shrink-0"
          >
            <Plus className="h-4 w-4" strokeWidth={1.8} />
          </SpringButton>
        </form>

        <AnimatePresence initial={false}>
          {todayWins.length > 0 ? (
            <ul className="mt-3 divide-y divide-neutral-100">
              {todayWins.map((win) => (
                <motion.li
                  key={win.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  transition={{ type: "spring", stiffness: 460, damping: 34 }}
                  className="group flex items-start justify-between gap-2.5 py-2.5 first:pt-1 last:pb-0"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#111111]" />
                    <div className="min-w-0">
                      <p className="break-words text-[13.5px] leading-snug text-[#111111]">
                        {win.text}
                      </p>
                      <span className="mt-0.5 block text-[11px] tabular-nums text-neutral-400">
                        {formatTime(win.createdAt)}
                        {win.tag ? ` · ${win.tag}` : ""}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWinToDelete({ id: win.id, text: win.text })}
                    aria-label="Remove win"
                    className="shrink-0 cursor-pointer rounded-lg p-1 text-neutral-300 opacity-75 transition-colors hover:bg-neutral-100 hover:text-neutral-600 group-hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </motion.li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[12.5px] text-neutral-400">
              Small wins count. Hit enter to keep your first one today.
            </p>
          )}
        </AnimatePresence>
      </section>

      {/* Voice Journal quick-capture card */}
      <section className="k27-card rounded-[22px] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-[#111111]" strokeWidth={1.5} />
              <h2 className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#111111]">
                Voice Journal
              </h2>
            </div>
            <p className="mt-0.5 text-[12px] text-neutral-500">
              {isPro
                ? "Pro · Unlimited voice notes · tap A→ to transcribe."
                : voiceLimitReached
                ? `All ${MAX_DAILY_VOICE_NOTES} free voice notes used today.`
                : `${MAX_DAILY_VOICE_NOTES - todayVoices.length} of ${MAX_DAILY_VOICE_NOTES} left today · tap A→ to transcribe.`}
            </p>
          </div>
          {voiceLimitReached && !isPro && onOpenUpgrade ? (
            <SpringButton size="sm" variant="secondary" onClick={onOpenUpgrade}>
              Upgrade Pro
            </SpringButton>
          ) : (
            <SpringButton
              size="sm"
              onClick={onOpenVoiceSheet}
              disabled={voiceLimitReached}
            >
              <Mic className="h-3.5 w-3.5" strokeWidth={1.65} />
              {voiceLimitReached ? "Limit reached" : "Record"}
            </SpringButton>
          )}
        </div>

        {todayVoices.length > 0 && (
          <div className="mt-3 space-y-2">
            {todayVoices.map((vn) => (
              <AudioNotePlayer
                key={vn.id}
                note={vn}
                getBlob={getVoiceNoteBlob}
                onSaveTranscript={(id, text) => {
                  updateVoiceNoteTranscript(id, text);
                  showToast("Voice note transcribed");
                }}
                onDelete={(note) => setVoiceToDelete(note)}
                compact
              />
            ))}
          </div>
        )}
      </section>

      {/* Compact Daily Goal Check-ins */}
      <section className="k27-card rounded-[22px] p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#111111]">
            Goal Check-ins
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("goals")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
          >
            <span className="tabular-nums">
              {completedTodayCount}/{todayGoals.length}
            </span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>

        {todayGoals.length > 0 ? (
          <div className="-mx-2.5 divide-y divide-neutral-100/80">
            {todayGoals.slice(0, 5).map((goal) => {
              const done = isGoalDoneToday(goal, todayKey);
              const progress = getGoalProgress(goal, todayKey);
              const tracking = getEffectiveTrackingType(goal);
              const needsCalculator =
                tracking === "money" ||
                tracking === "percent" ||
                (tracking === "count" && goal.targetCount > 10);
              return (
                <AnimatedCheckbox
                  key={goal.id}
                  checked={done}
                  onChange={() => {
                    if (needsCalculator) {
                      onNavigate("goals");
                      return;
                    }
                    handleToggleGoal(goal.id);
                  }}
                  label={goal.title}
                  subtitle={goal.note}
                  meta={progress.compactLabel}
                />
              );
            })}
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-dashed border-neutral-200 px-3.5 py-3">
            <span className="text-[12.5px] text-neutral-500">No active goals yet.</span>
            <SpringButton variant="secondary" size="xs" onClick={onOpenGoalSheet}>
              Add one
            </SpringButton>
          </div>
        )}
      </section>

      {/* Quick Mood & Energy Selector */}
      <section className="k27-card rounded-[22px] p-4">
        <MoodSelector
          mood={todayEntry?.mood}
          energy={todayEntry?.energy}
          onMoodChange={(m) => {
            setTodayMood(m);
            showToast("Mood noted", "default");
          }}
          onEnergyChange={(en) => {
            setTodayEnergy(en);
            showToast("Energy updated", "default");
          }}
        />
      </section>

      <ConfirmModal
        open={Boolean(winToDelete)}
        title="Delete this win?"
        description={`"${winToDelete?.text ?? ""}" will be removed from today's wins.`}
        confirmLabel="Delete win"
        onCancel={() => setWinToDelete(null)}
        onConfirm={() => {
          if (!winToDelete) return;
          deleteWin(todayKey, winToDelete.id);
          setWinToDelete(null);
          showToast("Win removed", "default");
        }}
      />

      <ConfirmModal
        open={Boolean(voiceToDelete)}
        title="Delete voice note?"
        description="This audio recording will be permanently removed from your account."
        confirmLabel="Delete audio"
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
