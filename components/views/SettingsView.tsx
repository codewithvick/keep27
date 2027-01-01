"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Cloud,
  Database,
  Download,
  LogOut,
  RefreshCw,
  Share,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { SpringButton } from "@/components/ui/SpringButton";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import { useKeep27Store } from "@/lib/useKeep27Store";
import { useAuth } from "@/lib/useAuth";
import { usePwa } from "@/components/PwaRegistrar";
import { useToast } from "@/components/ui/ToastProvider";
import { AVATAR_SEEDS, cn, getDiceBearUrl } from "@/lib/utils";

interface SettingsViewProps {
  onBack?: () => void;
}

export function SettingsView({ onBack }: SettingsViewProps) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const {
    state,
    syncMode,
    hasSampleData,
    updateProfile,
    clearSampleData,
    restoreSampleData,
    exportDataJson,
  } = useKeep27Store();
  const { canInstall, isStandalone, isIos, triggerInstall } = usePwa();
  const { showToast } = useToast();

  const [nameInput, setNameInput] = useState(state.profile.name);
  const [seedInput, setSeedInput] = useState(state.profile.avatarSeed);
  const [confirmClearSample, setConfirmClearSample] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useEffect(() => {
    setNameInput(state.profile.name);
    setSeedInput(state.profile.avatarSeed);
  }, [state.profile.name, state.profile.avatarSeed]);

  const totalWins = state.entries.reduce((acc, e) => acc + e.wins.length, 0);

  const handleCycleAvatar = () => {
    const idx = AVATAR_SEEDS.indexOf(
      state.profile.avatarSeed as (typeof AVATAR_SEEDS)[number]
    );
    const nextSeed = AVATAR_SEEDS[(idx + 1) % AVATAR_SEEDS.length];
    setSeedInput(nextSeed);
    updateProfile({ avatarSeed: nextSeed });
    showToast(`Avatar updated (${nextSeed})`, "default");
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      name: nameInput.trim() || "Friend",
      avatarSeed: seedInput.trim() || "keep27",
    });
    showToast("Profile saved");
  };

  const handleExport = () => {
    const json = exportDataJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `keep27-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup exported");
  };

  const handleInstallClick = async () => {
    const outcome = await triggerInstall();
    if (outcome === "accepted") {
      showToast("keep27 installed");
    } else if (outcome === "dismissed") {
      showToast("Install dismissed", "default");
    }
  };

  const handleSignOut = async () => {
    await logout();
    setConfirmSignOut(false);
    showToast("Signed out", "default");
    router.push("/");
  };

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400">
            Account &amp; Preferences
          </p>
          <h1 className="mt-0.5 text-[24px] font-semibold tracking-[-0.025em] text-[#111111]">
            Profile &amp; Settings
          </h1>
        </div>
        {onBack && (
          <SpringButton variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
            Back
          </SpringButton>
        )}
      </header>

      {/* Install keep27 PWA banner */}
      {!isStandalone && !state.profile.installBannerDismissed && (
        <section className="k27-card relative rounded-[22px] p-4">
          <button
            type="button"
            onClick={() => updateProfile({ installBannerDismissed: true })}
            aria-label="Dismiss install banner"
            className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <div className="flex items-start gap-3 pr-6">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200/70 bg-[#FAFAFA] text-[#111111]">
              <Smartphone className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[14px] font-semibold tracking-[-0.02em] text-[#111111]">
                Install keep27
              </h2>
              {canInstall ? (
                <>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-neutral-500">
                    Add keep27 to your home screen for instant offline access and a full-screen journal.
                  </p>
                  <SpringButton size="sm" className="mt-3" onClick={handleInstallClick}>
                    Install app
                  </SpringButton>
                </>
              ) : isIos ? (
                <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500">
                  In Safari, tap{" "}
                  <span className="inline-flex items-center gap-0.5 font-medium text-[#111111]">
                    <Share className="inline h-3.5 w-3.5" strokeWidth={1.6} /> Share
                  </span>{" "}
                  then choose{" "}
                  <span className="font-medium text-[#111111]">Add to Home Screen</span>.
                </p>
              ) : (
                <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500">
                  Use your browser&apos;s menu or address bar install icon to keep{" "}
                  <span className="font-medium text-[#111111]">keep27</span> offline on your home screen.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Identity & DiceBear Notionists Avatar Switcher */}
      <section className="k27-card rounded-[22px] p-4">
        <div className="flex items-center gap-3.5">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-neutral-200/80 bg-[#F4F4F5]">
            <img
              src={getDiceBearUrl(seedInput || state.profile.avatarSeed)}
              alt="Profile avatar"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[#111111]">
              {state.profile.name}
            </h2>
            <p className="truncate text-[12px] text-neutral-500">
              {user?.email || `Avatar seed · ${state.profile.avatarSeed}`}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <SpringButton variant="secondary" size="xs" onClick={handleCycleAvatar}>
                <RefreshCw className="h-3 w-3" strokeWidth={1.6} />
                Cycle avatar
              </SpringButton>
              {user && (
                <SpringButton
                  variant="ghost"
                  size="xs"
                  onClick={() => setConfirmSignOut(true)}
                  className="text-neutral-500 hover:text-red-600"
                >
                  <LogOut className="h-3 w-3" strokeWidth={1.6} />
                  Sign out
                </SpringButton>
              )}
            </div>
          </div>
        </div>

        {/* Preset seeds */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {AVATAR_SEEDS.slice(0, 8).map((seed) => {
            const active = state.profile.avatarSeed === seed;
            return (
              <button
                key={seed}
                type="button"
                onClick={() => {
                  setSeedInput(seed);
                  updateProfile({ avatarSeed: seed });
                }}
                className={cn(
                  "cursor-pointer rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                  active
                    ? "border-[#111111] bg-[#111111] text-[#FAFAFA]"
                    : "border-neutral-200/80 bg-[#FAFAFA] text-neutral-600 hover:border-neutral-300"
                )}
              >
                {seed}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3 border-t border-neutral-100 pt-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1 block text-[11.5px] font-medium text-neutral-500"
              >
                Your name
              </label>
              <input
                id="profile-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Alex"
                className="h-9.5 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3 text-[13.5px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="avatar-seed"
                className="mb-1 block text-[11.5px] font-medium text-neutral-500"
              >
                Custom avatar seed
              </label>
              <input
                id="avatar-seed"
                type="text"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                placeholder="Any word..."
                className="h-9.5 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3 text-[13.5px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <SpringButton type="submit" size="sm">
              <Check className="h-3.5 w-3.5" strokeWidth={1.7} />
              Save profile
            </SpringButton>
          </div>
        </form>
      </section>

      {/* Cloud Sync & Storage */}
      <section className="k27-card rounded-[22px] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {syncMode === "cloud" ? (
              <Cloud className="h-4 w-4 text-[#111111]" strokeWidth={1.5} />
            ) : (
              <Database className="h-4 w-4 text-[#111111]" strokeWidth={1.5} />
            )}
            <h2 className="text-[14px] font-semibold tracking-[-0.02em] text-[#111111]">
              {syncMode === "cloud" ? "Your Journal Backup" : "Saved on This Device"}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-neutral-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {syncMode === "cloud" ? "Backed up" : "Saved locally"}
          </span>
        </div>
        <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500">
          {syncMode === "cloud"
            ? "Your journal pages, wins, goals, and voice notes stay privately backed up to your account and available even without signal."
            : "Your entries, goals, and voice notes are kept safely on this device."}
        </p>

        <div className="mt-3 grid grid-cols-4 gap-2 rounded-2xl border border-neutral-200/60 bg-[#FAFAFA] p-2.5 text-center">
          <div>
            <p className="text-[15px] font-semibold tabular-nums text-[#111111]">
              {state.entries.length}
            </p>
            <p className="text-[10.5px] text-neutral-400">Days</p>
          </div>
          <div>
            <p className="text-[15px] font-semibold tabular-nums text-[#111111]">
              {totalWins}
            </p>
            <p className="text-[10.5px] text-neutral-400">Wins</p>
          </div>
          <div>
            <p className="text-[15px] font-semibold tabular-nums text-[#111111]">
              {state.voiceNotes.length}
            </p>
            <p className="text-[10.5px] text-neutral-400">Audio</p>
          </div>
          <div>
            <p className="text-[15px] font-semibold tabular-nums text-[#111111]">
              {state.goals.length}
            </p>
            <p className="text-[10.5px] text-neutral-400">Goals</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <SpringButton variant="secondary" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
            Export JSON
          </SpringButton>

          {hasSampleData ? (
            <SpringButton
              variant="secondary"
              size="sm"
              onClick={() => setConfirmClearSample(true)}
              className="text-red-600 hover:border-red-200 hover:bg-red-50/50"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              Clear Sample Data
            </SpringButton>
          ) : (
            <SpringButton
              variant="soft"
              size="sm"
              onClick={() => {
                restoreSampleData();
                showToast("Sample data restored", "default");
              }}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
              Load Sample Data
            </SpringButton>
          )}
        </div>
      </section>

      <footer className="flex items-center justify-center gap-4 pb-2 text-[11.5px] text-neutral-400">
        <span>keep27</span>
        <span>·</span>
        <Link href="/privacy" className="hover:text-[#111111]">
          Privacy Policy
        </Link>
        <span>·</span>
        <Link href="/terms" className="hover:text-[#111111]">
          Terms
        </Link>
      </footer>

      <ConfirmModal
        open={confirmClearSample}
        title="Clear sample data?"
        description="This removes the pre-seeded sample entries and goals while keeping anything you wrote or recorded."
        confirmLabel="Clear sample data"
        onCancel={() => setConfirmClearSample(false)}
        onConfirm={async () => {
          await clearSampleData();
          setConfirmClearSample(false);
          showToast("Sample data cleared", "default");
        }}
      />

      <ConfirmModal
        open={confirmSignOut}
        title="Sign out of keep27?"
        description="Your cloud-synced journal stays safely backed up whenever you sign back in."
        confirmLabel="Sign out"
        destructive={false}
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={handleSignOut}
      />
    </div>
  );
}
