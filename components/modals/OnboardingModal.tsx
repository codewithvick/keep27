"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Cake,
  Check,
  Mic,
  RefreshCw,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { MoodSelector } from "@/components/ui/MoodSelector";
import { SpringButton } from "@/components/ui/SpringButton";
import { VoiceRecorder } from "@/components/audio/VoiceRecorder";
import type {
  EnergyLevel,
  GoalCategory,
  GoalFrequency,
  GoalTrackingType,
  MoodLevel,
  UserProfile,
} from "@/lib/types";
import {
  AVATAR_SEEDS,
  cn,
  detectGoalDefaultsFromTitle,
  getBirthdayInfo,
  getDiceBearUrl,
} from "@/lib/utils";

interface OnboardingModalProps {
  open: boolean;
  profile: UserProfile;
  todayKey: string;
  usedVoicesToday: number;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onAddGoal: (input: {
    title: string;
    category: GoalCategory;
    frequency: GoalFrequency;
    trackingType?: GoalTrackingType;
    currency?: string;
    unit?: string;
    targetCount: number;
    deadline?: string;
    tag?: string;
  }) => void;
  onAddWin: (text: string) => void;
  onSetMood?: (mood: MoodLevel) => void;
  onSetEnergy?: (energy: EnergyLevel) => void;
  onSaveVoice: (payload: {
    dateKey: string;
    title: string;
    durationSec: number;
    mimeType: string;
    blob: Blob;
    transcript?: string;
    waveform: number[];
  }) => Promise<void>;
  onComplete: () => void;
}

const STEP_COUNT = 4;

const GOAL_PLACEHOLDERS = [
  "Move my body for 20 minutes each day",
  "Read 12 books before December",
  "Build and ship something I'm proud of",
];

const WIN_SUGGESTIONS = [
  "Started my keep27 journal",
  "Took time to reflect on my year",
  "Showed up for myself today",
];

export function OnboardingModal({
  open,
  profile,
  todayKey,
  usedVoicesToday,
  onUpdateProfile,
  onAddGoal,
  onAddWin,
  onSetMood,
  onSetEnergy,
  onSaveVoice,
  onComplete,
}: OnboardingModalProps) {
  const year = new Date().getFullYear();

  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.name || "");
  const [avatarSeed, setAvatarSeed] = useState(profile.avatarSeed || "Soren");
  const [birthDate, setBirthDate] = useState(profile.birthDate || "");
  const [goals, setGoals] = useState<[string, string, string]>(["", "", ""]);
  const [goalKinds, setGoalKinds] = useState<[GoalCategory, GoalCategory, GoalCategory]>([
    "daily",
    "milestone",
    "milestone",
  ]);
  const [firstWin, setFirstWin] = useState("");
  const [mood, setMood] = useState<MoodLevel | undefined>(undefined);
  const [energy, setEnergy] = useState<EnergyLevel | undefined>(undefined);
  const [savedBasics, setSavedBasics] = useState(false);
  const initializedRef = useRef(false);
  const birthdayInfo = getBirthdayInfo(birthDate);

  // Initialize form fields only once when the modal opens so background sync never wipes selections
  useEffect(() => {
    if (!open) {
      initializedRef.current = false;
      return;
    }
    if (initializedRef.current) return;
    initializedRef.current = true;
    setName(profile.name || "");
    setAvatarSeed(profile.avatarSeed || "Soren");
    setBirthDate(profile.birthDate || "");
  }, [open, profile.name, profile.avatarSeed, profile.birthDate]);

  const cycleAvatar = () => {
    const idx = AVATAR_SEEDS.indexOf(avatarSeed as (typeof AVATAR_SEEDS)[number]);
    setAvatarSeed(AVATAR_SEEDS[(idx + 1) % AVATAR_SEEDS.length]);
  };

  const commitSteps1To3 = () => {
    if (savedBasics) return;
    onUpdateProfile({
      name: name.trim() || profile.name || "Friend",
      avatarSeed: avatarSeed.trim() || "Soren",
      birthDate: birthDate || undefined,
    });

    goals.forEach((raw, idx) => {
      const title = raw.trim();
      if (!title) return;
      const cat = goalKinds[idx];
      const detected = cat !== "daily" ? detectGoalDefaultsFromTitle(title) : {};
      const trackingType: GoalTrackingType =
        detected.trackingType || (cat === "daily" ? "habit" : cat === "weekly" ? "count" : "percent");
      const targetCount =
        detected.targetCount ?? (cat === "daily" ? 1 : cat === "weekly" ? 4 : 100);
      onAddGoal({
        title,
        category: cat,
        frequency: cat === "daily" ? "daily" : cat === "weekly" ? "weekly" : "once",
        trackingType,
        currency: detected.currency,
        targetCount,
        deadline: cat === "milestone" ? `${year}-12-31` : undefined,
        tag: "Personal",
      });
    });

    if (firstWin.trim()) {
      onAddWin(firstWin.trim());
    }
    if (mood) {
      onSetMood?.(mood);
    }
    if (energy) {
      onSetEnergy?.(energy);
    }

    setSavedBasics(true);
  };

  const handleFinish = () => {
    commitSteps1To3();
    onUpdateProfile({ onboardingCompleted: true });
    onComplete();
  };

  const handleSkipAll = () => {
    onUpdateProfile({
      name: name.trim() || profile.name || "Friend",
      avatarSeed: avatarSeed.trim() || profile.avatarSeed || "Soren",
      birthDate: birthDate || profile.birthDate || undefined,
      onboardingCompleted: true,
    });
    onComplete();
  };

  const handleNext = () => {
    if (step === 2) {
      commitSteps1To3();
    }
    if (step < STEP_COUNT - 1) {
      setStep((s) => s + 1);
    } else {
      handleFinish();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to keep27"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-neutral-950/35 backdrop-blur-[4px]"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 400, damping: 34 }}
            className="relative z-10 flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[30px] border border-neutral-200/90 bg-white shadow-[0_24px_64px_rgba(17,17,17,0.22)] sm:rounded-[30px]"
          >
            {/* Header + 4-step progress bar */}
            <div className="border-b border-neutral-100 px-5 pt-4 pb-3.5">
              <div className="flex items-center justify-between gap-2">
                <BrandMark size={24} />
                <button
                  type="button"
                  onClick={handleSkipAll}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                >
                  Skip
                  <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
              </div>

              <div className="mt-3.5 grid grid-cols-4 gap-1.5">
                {Array.from({ length: STEP_COUNT }).map((_, i) => (
                  <div
                    key={i}
                    className="h-1 overflow-hidden rounded-full bg-neutral-100"
                  >
                    <motion.div
                      initial={false}
                      animate={{ width: i <= step ? "100%" : "0%" }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full bg-[#111111]"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              <AnimatePresence mode="wait" initial={false}>
                {step === 0 && (
                  <motion.div
                    key="step-0"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-4"
                  >
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                        Step 1 of 4
                      </p>
                      <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[#111111]">
                        Make it feel like yours
                      </h2>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-500">
                        Confirm your name, pick your avatar, and add your birthday so we can
                        celebrate with you.
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-3">
                      <div className="flex items-center gap-3">
                        <div className="h-13 w-13 overflow-hidden rounded-2xl border border-neutral-200/80 bg-[#F4F4F5]">
                          <img
                            src={getDiceBearUrl(avatarSeed)}
                            alt="Avatar preview"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div>
                          <p className="text-[13px] font-medium text-[#111111]">Your avatar</p>
                          <p className="text-[11.5px] text-neutral-400">Seed: {avatarSeed}</p>
                        </div>
                      </div>
                      <SpringButton variant="secondary" size="xs" onClick={cycleAvatar}>
                        <RefreshCw className="h-3 w-3" strokeWidth={1.6} />
                        Shuffle
                      </SpringButton>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="ob-name"
                          className="mb-1 block text-[12px] font-medium text-neutral-500"
                        >
                          What should we call you?
                        </label>
                        <input
                          id="ob-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Your first name"
                          className="h-10.5 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[14px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <CustomDatePicker
                        mode="birthday"
                        value={birthDate}
                        onChange={setBirthDate}
                        label={
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-neutral-500">
                            <Cake className="h-3.5 w-3.5 text-neutral-400" strokeWidth={1.6} />
                            Date of birth <span className="text-neutral-400">(optional)</span>
                          </span>
                        }
                        rightSlot={
                          birthdayInfo.valid && birthdayInfo.age !== undefined ? (
                            <span className="text-[11.5px] font-medium tabular-nums text-neutral-600">
                              {birthdayInfo.isToday
                                ? `Happy ${birthdayInfo.age}th today!`
                                : `${birthdayInfo.age} years old`}
                            </span>
                          ) : undefined
                        }
                      />
                    </div>
                  </motion.div>
                )}

                {step === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-4"
                  >
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                        <Target className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                        Step 2 of 4 · {year}
                      </span>
                      <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[#111111]">
                        3 goals for {year}
                      </h2>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-500">
                        Name three promises you want to keep this year. Leave any blank if you
                        want to add them later.
                      </p>
                    </div>

                    <div className="space-y-3">
                      {[0, 1, 2].map((idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-3"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold tabular-nums text-neutral-400">
                              0{idx + 1}
                            </span>
                            <div className="inline-flex gap-1">
                              {(
                                [
                                  { id: "daily", label: "Daily" },
                                  { id: "weekly", label: "Weekly" },
                                  { id: "milestone", label: `${year} goal` },
                                ] as const
                              ).map((kind) => (
                                <button
                                  key={kind.id}
                                  type="button"
                                  onClick={() =>
                                    setGoalKinds((prev) => {
                                      const next = [...prev] as [
                                        GoalCategory,
                                        GoalCategory,
                                        GoalCategory,
                                      ];
                                      next[idx] = kind.id;
                                      return next;
                                    })
                                  }
                                  style={
                                    goalKinds[idx] === kind.id
                                      ? { backgroundColor: "#111111", color: "#FFFFFF" }
                                      : undefined
                                  }
                                  className={cn(
                                    "cursor-pointer rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-colors",
                                    goalKinds[idx] === kind.id
                                      ? "bg-[#111111] text-white"
                                      : "bg-white text-neutral-500 hover:text-[#111111]"
                                  )}
                                >
                                  {kind.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={goals[idx]}
                            onChange={(e) =>
                              setGoals((prev) => {
                                const next = [...prev] as [string, string, string];
                                next[idx] = e.target.value;
                                return next;
                              })
                            }
                            placeholder={GOAL_PLACEHOLDERS[idx]}
                            className="h-9.5 w-full rounded-xl border border-neutral-200/80 bg-white px-3 text-[13.5px] text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div
                    key="step-2"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-4"
                  >
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                        <Sparkles className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                        Step 3 of 4
                      </span>
                      <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[#111111]">
                        Log your first win
                      </h2>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-500">
                        Big or small—what&apos;s one good thing you did or felt proud of today?
                      </p>
                    </div>

                    <textarea
                      rows={3}
                      value={firstWin}
                      onChange={(e) => setFirstWin(e.target.value)}
                      placeholder="e.g., Showed up and planned my year calmly..."
                      className="w-full resize-none rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-3.5 text-[14px] leading-relaxed text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none"
                    />

                    <div className="flex flex-wrap gap-1.5">
                      {WIN_SUGGESTIONS.map((s) => {
                        const active = firstWin.trim() === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setFirstWin(s)}
                            style={
                              active
                                ? { backgroundColor: "#111111", color: "#FAFAFA", borderColor: "#111111" }
                                : undefined
                            }
                            className={cn(
                              "cursor-pointer rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors",
                              active
                                ? "border-[#111111] bg-[#111111] text-white"
                                : "border-neutral-200/80 bg-[#FAFAFA] text-neutral-600 hover:border-neutral-300 hover:text-[#111111]"
                            )}
                          >
                            {active ? "✓ " : "+ "}
                            {s}
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-2xl border border-neutral-200/75 bg-[#FAFAFA] p-3.5">
                      <MoodSelector
                        mood={mood}
                        energy={energy}
                        onMoodChange={setMood}
                        onEnergyChange={setEnergy}
                      />
                    </div>
                  </motion.div>
                )}

                {step === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-4"
                  >
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                        <Mic className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                        Step 4 of 4 · Optional
                      </span>
                      <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[#111111]">
                        Leave a voice note for {year}
                      </h2>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-500">
                        Say how today feels in your own voice. You can listen back months from
                        now—or skip and record anytime.
                      </p>
                    </div>

                    <VoiceRecorder
                      dateKey={todayKey}
                      usedForDate={usedVoicesToday}
                      isPro={profile.plan === "pro"}
                      onSave={async (payload) => {
                        await onSaveVoice(payload);
                        handleFinish();
                      }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Footer Navigation */}
            <div className="flex items-center justify-between gap-2 border-t border-neutral-100 bg-[#FAFAFA]/70 px-5 py-3.5 pb-[max(0.95rem,env(safe-area-inset-bottom))]">
              {step > 0 ? (
                <SpringButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Back
                </SpringButton>
              ) : (
                <span className="text-[11.5px] text-neutral-400">Takes under a minute</span>
              )}

              {step < STEP_COUNT - 1 ? (
                <SpringButton size="sm" onClick={handleNext}>
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                </SpringButton>
              ) : (
                <SpringButton variant="secondary" size="sm" onClick={handleFinish}>
                  <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Finish &amp; enter keep27
                </SpringButton>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
