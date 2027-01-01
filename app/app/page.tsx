"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { BrandMark } from "@/components/BrandMark";
import { BottomNav } from "@/components/BottomNav";
import { TodayView } from "@/components/views/TodayView";
import { JournalView } from "@/components/views/JournalView";
import { GoalsView } from "@/components/views/GoalsView";
import { RecapView } from "@/components/views/RecapView";
import { SettingsView } from "@/components/views/SettingsView";
import { QuickActionSheet } from "@/components/modals/QuickActionSheet";
import { GoalSheet } from "@/components/modals/GoalSheet";
import { JournalSheet } from "@/components/modals/JournalSheet";
import { VoiceRecordSheet } from "@/components/modals/VoiceRecordSheet";
import { OnboardingModal } from "@/components/modals/OnboardingModal";
import { UpgradeProSheet } from "@/components/modals/UpgradeProSheet";
import { useAuth } from "@/lib/useAuth";
import { useKeep27Store } from "@/lib/useKeep27Store";
import { useToast } from "@/components/ui/ToastProvider";
import type { AppTab, Goal, JournalEntry } from "@/lib/types";

export default function AppWorkspacePage() {
  const router = useRouter();
  const { user, loading: authLoading, configured } = useAuth();
  const {
    state,
    hydrated,
    todayKey,
    todayEntry,
    allTags,
    addWin,
    setTodayMood,
    setTodayEnergy,
    addGoal,
    updateGoal,
    updateProfile,
    saveJournalEntry,
    addVoiceNote,
    addCustomTag,
  } = useKeep27Store();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AppTab>("today");
  const [quickOpen, setQuickOpen] = useState(false);

  const [goalSheetOpen, setGoalSheetOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  const [journalSheetOpen, setJournalSheetOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);

  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);
  const [voiceDateKey, setVoiceDateKey] = useState<string>(todayKey);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const isPro = state.profile.plan === "pro";

  const winInputRef = useRef<HTMLInputElement | null>(null);

  // Require signup/signin whenever Firebase Auth is configured
  useEffect(() => {
    if (configured && !authLoading && !user) {
      router.replace("/auth");
    }
  }, [configured, authLoading, user, router]);

  if (configured && (authLoading || !user || !hydrated)) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAFAFA] px-6">
        <BrandMark size={34} />
        <p className="mt-3 text-[13px] text-neutral-400">Opening your journal...</p>
      </div>
    );
  }

  const openNewGoal = () => {
    setEditingGoal(null);
    setGoalSheetOpen(true);
  };

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setGoalSheetOpen(true);
  };

  const openJournalForToday = () => {
    setEditingEntry(todayEntry ?? null);
    setJournalSheetOpen(true);
  };

  const openEditEntry = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setJournalSheetOpen(true);
  };

  const openVoiceForDate = (dateKey: string) => {
    setVoiceDateKey(dateKey);
    setVoiceSheetOpen(true);
  };

  return (
    <div className="min-h-dvh bg-[#FAFAFA]">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#FAFAFA] sm:border-x sm:border-neutral-200/75">
        <main className="flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === "today" && (
                <TodayView
                  winInputRef={winInputRef}
                  onNavigate={setActiveTab}
                  onOpenVoiceSheet={() => openVoiceForDate(todayKey)}
                  onOpenJournalSheet={openJournalForToday}
                  onOpenGoalSheet={openNewGoal}
                  onOpenUpgrade={() => setUpgradeOpen(true)}
                />
              )}

              {activeTab === "goals" && (
                <GoalsView onNewGoal={openNewGoal} onEditGoal={openEditGoal} />
              )}

              {activeTab === "journal" && (
                <JournalView
                  onNewEntry={openJournalForToday}
                  onEditEntry={openEditEntry}
                  onRecordForDate={openVoiceForDate}
                />
              )}

              {activeTab === "recap" && <RecapView />}

              {activeTab === "settings" && (
                <SettingsView onBack={() => setActiveTab("today")} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <BottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onQuickAction={() => setQuickOpen(true)}
      />

      <QuickActionSheet
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onSelectWin={() => {
          setActiveTab("today");
          window.setTimeout(() => {
            winInputRef.current?.focus();
            winInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 220);
        }}
        onSelectVoice={() => openVoiceForDate(todayKey)}
        onSelectJournal={openJournalForToday}
        onSelectGoal={openNewGoal}
      />

      <VoiceRecordSheet
        open={voiceSheetOpen}
        onClose={() => setVoiceSheetOpen(false)}
        dateKey={voiceDateKey}
        usedForDate={state.voiceNotes.filter((v) => v.dateKey === voiceDateKey).length}
        isPro={isPro}
        onOpenUpgrade={() => setUpgradeOpen(true)}
        onSave={async (payload) => {
          await addVoiceNote(payload);
          showToast("Voice note saved");
        }}
      />

      <UpgradeProSheet
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        plan={state.profile.plan}
        proRequestedAt={state.profile.proRequestedAt}
        proBillingCycle={state.profile.proBillingCycle}
        onRequestPro={(cycle) => {
          updateProfile({
            proRequestedAt: new Date().toISOString(),
            proBillingCycle: cycle,
          });
          showToast("Pro upgrade requested");
        }}
      />

      <GoalSheet
        open={goalSheetOpen}
        onClose={() => setGoalSheetOpen(false)}
        editingGoal={editingGoal}
        availableTags={allTags}
        onSave={(data) => {
          if (editingGoal) {
            updateGoal(editingGoal.id, data);
            showToast("Goal updated");
          } else {
            addGoal(data);
            showToast("Goal created");
          }
        }}
      />

      <JournalSheet
        open={journalSheetOpen}
        onClose={() => setJournalSheetOpen(false)}
        entry={editingEntry}
        defaultDateKey={todayKey}
        availableTags={allTags}
        onAddCustomTag={addCustomTag}
        onSave={(data) => {
          saveJournalEntry(data);
          showToast("Entry saved");
        }}
      />

      {/* First-Time New Year Onboarding Flow */}
      <OnboardingModal
        open={hydrated && !state.profile.onboardingCompleted}
        profile={state.profile}
        todayKey={todayKey}
        usedVoicesToday={state.voiceNotes.filter((v) => v.dateKey === todayKey).length}
        onUpdateProfile={updateProfile}
        onAddGoal={addGoal}
        onAddWin={(text) => addWin(text, todayKey)}
        onSetMood={setTodayMood}
        onSetEnergy={setTodayEnergy}
        onSaveVoice={async (payload) => {
          await addVoiceNote(payload);
        }}
        onComplete={() => showToast("Welcome to keep27")}
      />
    </div>
  );
}
