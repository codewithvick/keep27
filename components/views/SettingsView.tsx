"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Cake,
  Check,
  Cloud,
  Crown,
  Database,
  Download,
  LogOut,
  RefreshCw,
  Share,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { SpringButton } from "@/components/ui/SpringButton";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import { UpgradeProSheet } from "@/components/modals/UpgradeProSheet";
import { useKeep27Store } from "@/lib/useKeep27Store";
import { useAuth } from "@/lib/useAuth";
import { usePwa } from "@/components/PwaRegistrar";
import { useToast } from "@/components/ui/ToastProvider";
import { AVATAR_SEEDS, cn, getBirthdayInfo, getDiceBearUrl, isHqAdminEmail } from "@/lib/utils";

interface SettingsViewProps {
  onBack?: () => void;
}

const REMINDER_TIMES = [
  { value: "08:00", label: "8:00 AM · Morning" },
  { value: "12:30", label: "12:30 PM · Midday" },
  { value: "18:00", label: "6:00 PM · Evening" },
  { value: "20:00", label: "8:00 PM · Unwind" },
  { value: "20:30", label: "8:30 PM · Default" },
  { value: "21:30", label: "9:30 PM · Night" },
  { value: "22:30", label: "10:30 PM · Late" },
];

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
  const [birthDateInput, setBirthDateInput] = useState(state.profile.birthDate ?? "");
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | "unsupported">("default");
  const [confirmClearSample, setConfirmClearSample] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const isPro = state.profile.plan === "pro";
  const isFounder = Boolean(user?.emailVerified && isHqAdminEmail(user?.email));

  useEffect(() => {
    setNameInput(state.profile.name);
  }, [state.profile.name]);

  useEffect(() => {
    setSeedInput(state.profile.avatarSeed);
  }, [state.profile.avatarSeed]);

  useEffect(() => {
    setBirthDateInput(state.profile.birthDate ?? "");
  }, [state.profile.birthDate]);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotifPermission("unsupported");
      return;
    }
    setNotifPermission(Notification.permission);
  }, []);

  const totalWins = state.entries.reduce((acc, e) => acc + e.wins.length, 0);
  const birthday = getBirthdayInfo(birthDateInput || state.profile.birthDate);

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
      birthDate: birthDateInput || undefined,
    });
    showToast("Profile saved");
  };

  const handleToggleNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Notifications aren't supported in this browser", "error");
      return;
    }

    if (state.profile.reminderEnabled) {
      updateProfile({ reminderEnabled: false });
      showToast("Daily reminders paused", "default");
      return;
    }

    let perm = Notification.permission;
    if (perm === "default") {
      perm = await Notification.requestPermission();
      setNotifPermission(perm);
    }

    if (perm === "granted") {
      updateProfile({
        reminderEnabled: true,
        reminderTime: state.profile.reminderTime || "20:30",
      });
      showToast("Daily reminders enabled");
    } else {
      showToast("Allow notifications in your browser settings", "error");
    }
  };

  const handleSendTestNotification = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Notifications aren't supported here", "error");
      return;
    }
    let perm = Notification.permission;
    if (perm === "default") {
      perm = await Notification.requestPermission();
      setNotifPermission(perm);
    }
    if (perm !== "granted") {
      showToast("Notifications are blocked in browser settings", "error");
      return;
    }

    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification("keep27 reminder", {
          body: `Hey ${state.profile.name || "friend"} — take two quiet minutes to keep today.`,
          icon: "/icons/icon-192.png",
        });
      } else {
        new Notification("keep27 reminder", {
          body: `Hey ${state.profile.name || "friend"} — take two quiet minutes to keep today.`,
          icon: "/icons/icon-192.png",
        });
      }
      showToast("Test notification sent");
    } catch {
      showToast("Could not display notification", "error");
    }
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
      showToast("keep27 added to your home screen");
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

      {/* Install keep27 banner */}
      {!isStandalone && !state.profile.installBannerDismissed && (
        <section className="k27-card relative rounded-[22px] p-4">
          <button
            type="button"
            onClick={() => updateProfile({ installBannerDismissed: true })}
            aria-label="Dismiss install banner"
            className="absolute top-3 right-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <div className="flex items-start gap-3 pr-6">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200/70 bg-[#FAFAFA] text-[#111111]">
              <Smartphone className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[14px] font-semibold tracking-[-0.02em] text-[#111111]">
                Keep keep27 on your home screen
              </h2>
              {canInstall ? (
                <>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-neutral-500">
                    Open your journal like an everyday app, even when your connection drops.
                  </p>
                  <SpringButton size="sm" className="mt-3" onClick={handleInstallClick}>
                    Add to home screen
                  </SpringButton>
                </>
              ) : isIos ? (
                <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500">
                  Tap{" "}
                  <span className="inline-flex items-center gap-0.5 font-medium text-[#111111]">
                    <Share className="inline h-3.5 w-3.5" strokeWidth={1.6} /> Share
                  </span>{" "}
                  in your browser bar, then choose{" "}
                  <span className="font-medium text-[#111111]">Add to Home Screen</span>.
                </p>
              ) : (
                <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500">
                  Use your browser&apos;s menu or address bar install button to keep{" "}
                  <span className="font-medium text-[#111111]">keep27</span> right on your home
                  screen.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Identity, Birthday & Avatar Switcher */}
      <section className="k27-card rounded-[22px] p-4">
        <div className="flex items-center gap-3.5">
          <div
            className={cn(
              "relative h-16 w-16 shrink-0 rounded-2xl",
              isPro && "ring-[1.75px] ring-[#111111] ring-offset-[2px] ring-offset-white"
            )}
          >
            <div className="h-full w-full overflow-hidden rounded-2xl border border-neutral-200/80 bg-[#F4F4F5]">
              <img
                src={getDiceBearUrl(seedInput || state.profile.avatarSeed)}
                alt="Profile avatar"
                className="h-full w-full object-cover"
              />
            </div>
            {isPro && (
              <span
                aria-label="keep27 Pro member"
                style={{ backgroundColor: "#111111", color: "#FAFAFA" }}
                className="absolute -right-1.5 -bottom-1.5 flex h-5.5 w-5.5 items-center justify-center rounded-full border-2 border-white bg-[#111111] text-white shadow-[0_3px_8px_rgba(17,17,17,0.28)]"
              >
                <Crown className="h-3 w-3" strokeWidth={2.1} />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[#111111]">
                {state.profile.name}
              </h2>
              {isPro && (
                <span
                  style={{ backgroundColor: "#111111", color: "#FAFAFA" }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#111111] px-2 py-0.5 text-[10.5px] font-semibold text-white"
                >
                  <Crown className="h-2.5 w-2.5" strokeWidth={2} />
                  Pro
                </span>
              )}
              {birthday.valid && birthday.age !== undefined && (
                <span className="shrink-0 rounded-full border border-neutral-200/80 bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium tabular-nums text-neutral-600">
                  Age {birthday.age}
                </span>
              )}
            </div>
            <p className="truncate text-[12px] text-neutral-500">
              {user?.email || `Avatar seed · ${state.profile.avatarSeed}`}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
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
                style={
                  active
                    ? { backgroundColor: "#111111", color: "#FAFAFA", borderColor: "#111111" }
                    : undefined
                }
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
                placeholder="Your name"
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

          {/* Date of birth — custom Month / Day / Year picker (never blank on iOS) */}
          <CustomDatePicker
            mode="birthday"
            value={birthDateInput}
            onChange={(val) => {
              setBirthDateInput(val);
              updateProfile({ birthDate: val || undefined });
              showToast(val ? "Birthday saved" : "Birthday cleared", "default");
            }}
            label={
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-neutral-500">
                <Cake className="h-3.5 w-3.5 text-neutral-400" strokeWidth={1.6} />
                Date of birth
              </span>
            }
            rightSlot={
              birthday.valid ? (
                <span className="text-[11px] font-medium tabular-nums text-neutral-500">
                  {birthday.isToday
                    ? birthday.age !== undefined
                      ? `Turning ${birthday.age} today!`
                      : "Happy Birthday today!"
                    : `${birthday.age !== undefined ? `${birthday.age} yrs · ` : ""}In ${birthday.daysUntil}d`}
                </span>
              ) : undefined
            }
          />

          <div className="flex justify-end">
            <SpringButton type="submit" size="sm">
              <Check className="h-3.5 w-3.5" strokeWidth={1.7} />
              Save profile
            </SpringButton>
          </div>
        </form>
      </section>

      {/* Membership & Upgrade to Pro — always sleek dark dot-grid */}
      <section className="k27-dot-grid-dark rounded-[22px] border border-neutral-800 bg-[#111111] p-4 text-[#FAFAFA] shadow-[0_14px_34px_-12px_rgba(17,17,17,0.42)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-white" strokeWidth={1.6} />
              <h2 className="text-[14.5px] font-semibold tracking-[-0.02em] text-white">
                keep27 Pro
              </h2>
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10.5px] font-medium",
                  isPro
                    ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                    : state.profile.proRequestedAt
                    ? "border-amber-300/30 bg-amber-400/15 text-amber-200"
                    : "border-white/15 bg-white/10 text-neutral-300"
                )}
              >
                {isPro
                  ? "Active"
                  : state.profile.proRequestedAt
                  ? "Requested"
                  : "Free plan"}
              </span>
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-neutral-300">
              {isPro
                ? "Unlimited daily voice notes (up to 5 min each) and priority cloud keepsakes are unlocked."
                : "Unlock unlimited daily voice notes, 5-minute recordings, and deeper yearly keepsakes."}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <SpringButton
            variant="secondary"
            size="sm"
            onClick={() => setUpgradeOpen(true)}
            className="border-white/20 bg-white text-[#111111] hover:bg-neutral-100"
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.65} />
            {isPro
              ? "View Pro perks"
              : state.profile.proRequestedAt
              ? "View Pro request"
              : "Upgrade to Pro"}
          </SpringButton>
          {!isPro && (
            <span className="text-[11.5px] tabular-nums text-neutral-400">
              From $3/mo · Free stays forever
            </span>
          )}
        </div>
      </section>

      {/* Private Founder HQ shortcut — rendered ONLY for kingsleyv350@gmail.com */}
      {isFounder && (
        <section className="k27-card rounded-[22px] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-white">
                <Shield className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div className="min-w-0">
                <h2 className="text-[14px] font-semibold tracking-[-0.02em] text-[#111111]">
                  Founder HQ
                </h2>
                <p className="truncate text-[12px] text-neutral-500">
                  Manage users, Pro requests &amp; audio storage
                </p>
              </div>
            </div>
            <Link href="/hq">
              <SpringButton variant="secondary" size="sm">
                Open /hq
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </SpringButton>
            </Link>
          </div>
        </section>
      )}

      {/* Daily Reminders & Notifications */}
      <section className="k27-card rounded-[22px] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#111111]" strokeWidth={1.5} />
              <h2 className="text-[14px] font-semibold tracking-[-0.02em] text-[#111111]">
                Daily Reminders
              </h2>
            </div>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-neutral-500">
              A gentle nudge to keep your wins, voice note, and birthday wishes.
            </p>
          </div>

          {/* Tactile amicro-style toggle switch */}
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(state.profile.reminderEnabled)}
            aria-label="Enable daily reminders"
            onClick={handleToggleNotifications}
            className={cn(
              "relative inline-flex h-6.5 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
              state.profile.reminderEnabled
                ? "border-[#111111] bg-[#111111]"
                : "border-neutral-300 bg-neutral-200/80"
            )}
          >
            <motion.span
              layout
              transition={{ type: "spring", stiffness: 520, damping: 32 }}
              className={cn(
                "block h-5 w-5 rounded-full bg-white shadow-sm",
                state.profile.reminderEnabled ? "ml-[21px]" : "ml-[2px]"
              )}
            />
          </button>
        </div>

        <div className="mt-4 space-y-3 border-t border-neutral-100 pt-3.5">
          <CustomDropdown
            label="Reminder time"
            value={state.profile.reminderTime || "20:30"}
            options={REMINDER_TIMES}
            onChange={(val) => {
              updateProfile({ reminderTime: val });
              showToast("Reminder time updated", "default");
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] text-neutral-400">
              {notifPermission === "granted" && "Notifications allowed"}
              {notifPermission === "denied" && "Blocked in browser settings"}
              {notifPermission === "default" && "Permission not requested yet"}
              {notifPermission === "unsupported" && "Not supported in this browser"}
            </span>
            <SpringButton
              variant="secondary"
              size="xs"
              onClick={handleSendTestNotification}
              disabled={notifPermission === "unsupported"}
            >
              Send test
            </SpringButton>
          </div>
        </div>
      </section>

      {/* Journal Backup & Storage */}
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
                showToast("Sample entries loaded", "default");
              }}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
              Try Sample Entries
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
        description="This removes the sample entries and goals while keeping anything you wrote or recorded."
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
        description="Your journal stays safely backed up whenever you sign back in."
        confirmLabel="Sign out"
        destructive={false}
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={handleSignOut}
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
    </div>
  );
}
