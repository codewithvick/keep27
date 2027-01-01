"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Crown,
  HardDrive,
  Mic,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { collection, doc, getDocs, setDoc } from "firebase/firestore";
import { BrandMark } from "@/components/BrandMark";
import { NotFoundView } from "@/components/NotFoundView";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { SpringButton } from "@/components/ui/SpringButton";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import { useAuth } from "@/lib/useAuth";
import { apiUrl } from "@/lib/apiOrigin";
import { getFirebaseDb } from "@/lib/firebase";
import { useToast } from "@/components/ui/ToastProvider";
import type { BillingCycle, PlanTier } from "@/lib/types";
import { cn, getBirthdayInfo, getDiceBearUrl, isHqAdminEmail } from "@/lib/utils";

interface HqUserRow {
  uid: string;
  name: string;
  email: string;
  avatarSeed: string;
  birthDate?: string;
  plan: PlanTier;
  proRequestedAt?: string;
  proBillingCycle?: BillingCycle;
  onboardingCompleted: boolean;
  updatedAt?: string;
  entriesCount: number;
  winsCount: number;
  goalsCount: number;
  voiceCount: number;
  voiceBytes: number;
}

interface HqStorageTelemetry {
  provider?: "cloudflare-r2" | "vercel-blob";
  storeLabel?: string;
  totalBlobs: number;
  totalBytes: number;
  quotaBytes: number;
  uploadsThisMonth: number;
  monthlyUploadQuota: number;
  perUser: Record<string, { count: number; bytes: number }>;
  recentBlobs: Array<{
    pathname: string;
    size: number;
    uploadedAt: string;
    uid: string;
  }>;
}

type UserFilter = "all" | "pro" | "requested" | "free";

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatRelativeDate(iso?: string): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export default function FounderHqPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const isAllowed = Boolean(user?.emailVerified && isHqAdminEmail(user.email));

  const [rows, setRows] = useState<HqUserRow[]>([]);
  const [storage, setStorage] = useState<HqStorageTelemetry | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<UserFilter>("all");
  const [pendingPlanChange, setPendingPlanChange] = useState<{
    row: HqUserRow;
    nextPlan: PlanTier;
  } | null>(null);
  const [savingUid, setSavingUid] = useState<string | null>(null);

  const loadHqData = useCallback(
    async (silent = false) => {
      if (!user || !isHqAdminEmail(user.email)) return;
      const db = getFirebaseDb();
      if (!db) return;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoadingData(true);
      }

      try {
        const token = await user.getIdToken();
        const [usersSnap, blobRes] = await Promise.all([
          getDocs(collection(db, "users")),
          fetch(apiUrl("/api/hq"), {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ]);

        const blobTelemetry: HqStorageTelemetry | null = blobRes?.storage ?? null;
        setStorage(blobTelemetry);

        const loadedRows = await Promise.all(
          usersSnap.docs.map(async (userDoc) => {
            const uid = userDoc.id;
            const data = userDoc.data() ?? {};

            const [entriesSnap, goalsSnap, voicesSnap] = await Promise.all([
              getDocs(collection(db, "users", uid, "entries")).catch(() => null),
              getDocs(collection(db, "users", uid, "goals")).catch(() => null),
              getDocs(collection(db, "users", uid, "voiceNotes")).catch(() => null),
            ]);

            let winsCount = 0;
            entriesSnap?.docs.forEach((ed) => {
              const eData = ed.data();
              if (Array.isArray(eData?.wins)) {
                winsCount += eData.wins.length;
              }
            });

            const updatedRaw = data.updatedAt;
            const updatedAt =
              typeof updatedRaw === "string"
                ? updatedRaw
                : updatedRaw && typeof updatedRaw.toDate === "function"
                ? updatedRaw.toDate().toISOString()
                : undefined;

            const blobInfo = blobTelemetry?.perUser?.[uid];

            return {
              uid,
              name: typeof data.name === "string" && data.name.trim() ? data.name : "Friend",
              email: typeof data.email === "string" ? data.email : "",
              avatarSeed:
                typeof data.avatarSeed === "string" && data.avatarSeed.trim()
                  ? data.avatarSeed
                  : typeof data.name === "string" && data.name.trim()
                  ? data.name
                  : "Soren",
              birthDate: typeof data.birthDate === "string" ? data.birthDate : undefined,
              plan: data.plan === "pro" ? ("pro" as PlanTier) : ("free" as PlanTier),
              proRequestedAt:
                typeof data.proRequestedAt === "string" && data.proRequestedAt
                  ? data.proRequestedAt
                  : undefined,
              proBillingCycle:
                data.proBillingCycle === "monthly" || data.proBillingCycle === "yearly"
                  ? (data.proBillingCycle as BillingCycle)
                  : undefined,
              onboardingCompleted: Boolean(data.onboardingCompleted),
              updatedAt,
              entriesCount: entriesSnap?.size ?? 0,
              winsCount,
              goalsCount: goalsSnap?.size ?? 0,
              voiceCount: voicesSnap?.size ?? blobInfo?.count ?? 0,
              voiceBytes: blobInfo?.bytes ?? 0,
            } satisfies HqUserRow;
          })
        );

        loadedRows.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
        setRows(loadedRows);
      } catch {
        showToast("Could not refresh HQ stats", "error");
      } finally {
        setLoadingData(false);
        setRefreshing(false);
      }
    },
    [user, showToast]
  );

  useEffect(() => {
    if (!authLoading && isAllowed) {
      void loadHqData(false);
    }
  }, [authLoading, isAllowed, loadHqData]);

  const handleConfirmPlanChange = async () => {
    if (!pendingPlanChange) return;
    const db = getFirebaseDb();
    if (!db) return;

    const { row, nextPlan } = pendingPlanChange;
    setSavingUid(row.uid);
    try {
      await setDoc(
        doc(db, "users", row.uid),
        {
          plan: nextPlan,
          proRequestedAt: nextPlan === "pro" ? null : row.proRequestedAt ?? null,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      setRows((prev) =>
        prev.map((item) =>
          item.uid === row.uid
            ? {
                ...item,
                plan: nextPlan,
                proRequestedAt: nextPlan === "pro" ? undefined : item.proRequestedAt,
              }
            : item
        )
      );
      showToast(
        nextPlan === "pro"
          ? `${row.name} upgraded to keep27 Pro`
          : `${row.name} moved to Free plan`
      );
    } catch {
      showToast("Failed to update user plan", "error");
    } finally {
      setSavingUid(null);
      setPendingPlanChange(null);
    }
  };

  const handleDismissRequest = async (row: HqUserRow) => {
    const db = getFirebaseDb();
    if (!db) return;
    setSavingUid(row.uid);
    try {
      await setDoc(
        doc(db, "users", row.uid),
        {
          proRequestedAt: null,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      setRows((prev) =>
        prev.map((item) =>
          item.uid === row.uid ? { ...item, proRequestedAt: undefined } : item
        )
      );
      showToast("Request dismissed", "default");
    } catch {
      showToast("Could not dismiss request", "error");
    } finally {
      setSavingUid(null);
    }
  };

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.users += 1;
        if (r.plan === "pro") acc.pro += 1;
        if (r.plan !== "pro" && r.proRequestedAt) acc.requests += 1;
        acc.wins += r.winsCount;
        acc.entries += r.entriesCount;
        acc.goals += r.goalsCount;
        acc.voices += r.voiceCount;
        return acc;
      },
      { users: 0, pro: 0, requests: 0, wins: 0, entries: 0, goals: 0, voices: 0 }
    );
  }, [rows]);

  const pendingRequests = useMemo(
    () => rows.filter((r) => r.plan !== "pro" && Boolean(r.proRequestedAt)),
    [rows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "pro" && r.plan !== "pro") return false;
      if (filter === "free" && r.plan !== "free") return false;
      if (filter === "requested" && !(r.plan !== "pro" && r.proRequestedAt)) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.uid.toLowerCase().includes(q)
      );
    });
  }, [rows, search, filter]);

  // Neutral loader while auth resolves — never leak HQ chrome before verifying
  if (authLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAFAFA] px-6">
        <BrandMark size={32} />
      </div>
    );
  }

  // Strictly invisible to anyone other than kingsleyv350@gmail.com
  if (!isAllowed) {
    return <NotFoundView />;
  }

  const storagePct = storage
    ? Math.min(100, Math.round((storage.totalBytes / storage.quotaBytes) * 1000) / 10)
    : 0;
  const uploadPct = storage
    ? Math.min(100, Math.round((storage.uploadsThisMonth / storage.monthlyUploadQuota) * 100))
    : 0;

  return (
    <div className="min-h-dvh bg-[#FAFAFA] text-[#111111]">
      <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link href="/app" aria-label="Back to keep27">
              <BrandMark size={28} />
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.04em] text-white">
              <Shield className="h-3 w-3" strokeWidth={1.8} />
              HQ
            </span>
          </div>

          <div className="flex items-center gap-2">
            <SpringButton
              variant="secondary"
              size="sm"
              onClick={() => void loadHqData(true)}
              disabled={refreshing || loadingData}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
                strokeWidth={1.65}
              />
              Refresh
            </SpringButton>
            <Link href="/app">
              <SpringButton variant="ghost" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.65} />
                Journal
              </SpringButton>
            </Link>
          </div>
        </header>

        {/* Dark editorial Founder Hero */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="k27-dot-grid-dark mt-5 rounded-[28px] border border-neutral-800 bg-[#111111] p-6 text-[#FAFAFA] shadow-[0_18px_44px_-16px_rgba(17,17,17,0.42)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-neutral-400">
                Founder Console · Private
              </p>
              <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-white">
                keep27 HQ
              </h1>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11.5px] font-medium text-neutral-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {user?.email}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <p className="text-[11px] font-medium text-neutral-400">Total Users</p>
              <p className="mt-1 text-[26px] font-semibold tabular-nums text-white">
                {loadingData ? "—" : totals.users}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <p className="text-[11px] font-medium text-neutral-400">Pro Members</p>
              <p className="mt-1 text-[26px] font-semibold tabular-nums text-white">
                {loadingData ? "—" : totals.pro}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <p className="text-[11px] font-medium text-neutral-400">Pro Requests</p>
              <p className="mt-1 text-[26px] font-semibold tabular-nums text-white">
                {loadingData ? "—" : totals.requests}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
              <p className="text-[11px] font-medium text-neutral-400">Voice Storage</p>
              <p className="mt-1 text-[22px] font-semibold tabular-nums text-white">
                {loadingData ? "—" : formatBytes(storage?.totalBytes ?? 0)}
              </p>
            </div>
          </div>
        </motion.section>

        {/* Platform Activity KPI Strip */}
        <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Wins Kept", value: totals.wins, icon: Sparkles },
            { label: "Journal Days", value: totals.entries, icon: BookOpen },
            { label: "Goals Created", value: totals.goals, icon: Target },
            { label: "Voice Notes", value: storage?.totalBlobs ?? totals.voices, icon: Mic },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="k27-card rounded-[22px] p-4">
                <div className="flex items-center justify-between text-neutral-400">
                  <span className="text-[11.5px] font-medium">{stat.label}</span>
                  <Icon className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                </div>
                <p className="mt-2 text-[22px] font-semibold tabular-nums text-[#111111]">
                  {loadingData ? "—" : stat.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* Pending Pro Upgrade Requests */}
        {pendingRequests.length > 0 && (
          <section className="k27-card mt-4 rounded-[24px] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-[#111111]" strokeWidth={1.65} />
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#111111]">
                  Pro Upgrade Requests
                </h2>
              </div>
              <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-white">
                {pendingRequests.length} waiting
              </span>
            </div>

            <div className="mt-3.5 divide-y divide-neutral-100">
              {pendingRequests.map((reqRow) => (
                <div
                  key={reqRow.uid}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={getDiceBearUrl(reqRow.avatarSeed)}
                      alt={reqRow.name}
                      className="h-10 w-10 shrink-0 rounded-xl border border-neutral-200/80 bg-[#F4F4F5]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-[#111111]">
                        {reqRow.name}
                      </p>
                      <p className="truncate text-[12px] text-neutral-500">
                        {reqRow.email || reqRow.uid} ·{" "}
                        <span className="capitalize">
                          {reqRow.proBillingCycle || "yearly"}
                        </span>{" "}
                        · {formatRelativeDate(reqRow.proRequestedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <SpringButton
                      variant="ghost"
                      size="xs"
                      disabled={savingUid === reqRow.uid}
                      onClick={() => void handleDismissRequest(reqRow)}
                    >
                      Dismiss
                    </SpringButton>
                    <SpringButton
                      size="xs"
                      disabled={savingUid === reqRow.uid}
                      onClick={() =>
                        setPendingPlanChange({ row: reqRow, nextPlan: "pro" })
                      }
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
                      Activate Pro
                    </SpringButton>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Audio Storage & Quota Health */}
        <section className="k27-card mt-4 rounded-[24px] p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-[#111111]" strokeWidth={1.6} />
              <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#111111]">
                Audio Storage Health
              </h2>
            </div>
            <span className="text-[11.5px] tabular-nums text-neutral-400">
              {storage?.storeLabel || "Audio Storage"}
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-neutral-200/70 bg-[#FAFAFA] p-3.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-neutral-600">Storage capacity</span>
                <span className="font-semibold tabular-nums text-[#111111]">
                  {formatBytes(storage?.totalBytes ?? 0)} /{" "}
                  {storage && storage.quotaBytes >= 10 * 1_073_741_824 ? "10 GB" : "1 GB"}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200/80">
                <div
                  style={{ width: `${Math.max(storage?.totalBytes ? 2 : 0, storagePct)}%` }}
                  className="h-full rounded-full bg-[#111111] transition-all"
                />
              </div>
              <p className="mt-1.5 text-[11px] tabular-nums text-neutral-400">
                {storagePct}% used · {storage?.totalBlobs ?? 0} audio files stored
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200/70 bg-[#FAFAFA] p-3.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-neutral-600">Monthly uploads</span>
                <span className="font-semibold tabular-nums text-[#111111]">
                  {(storage?.uploadsThisMonth ?? 0).toLocaleString()} /{" "}
                  {(storage?.monthlyUploadQuota ?? 2000).toLocaleString()}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200/80">
                <div
                  style={{
                    width: `${Math.max(storage?.uploadsThisMonth ? 2 : 0, uploadPct)}%`,
                  }}
                  className="h-full rounded-full bg-[#111111] transition-all"
                />
              </div>
              <p className="mt-1.5 text-[11px] tabular-nums text-neutral-400">
                {uploadPct}% of monthly free upload allowance
              </p>
            </div>
          </div>
        </section>

        {/* Member Directory */}
        <section className="k27-card mt-4 rounded-[24px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#111111]" strokeWidth={1.6} />
              <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#111111]">
                Members
              </h2>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-neutral-500">
                {filteredRows.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
                  strokeWidth={1.6}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or email..."
                  className="h-8.5 w-48 rounded-full border border-neutral-200/80 bg-[#FAFAFA] pr-3 pl-8 text-[12.5px] text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:bg-white focus:outline-none sm:w-56"
                />
              </div>

              <CustomDropdown
                variant="pill"
                align="right"
                value={filter}
                options={[
                  { value: "all", label: "All members" },
                  { value: "pro", label: "Pro" },
                  { value: "requested", label: "Pro requested" },
                  { value: "free", label: "Free" },
                ]}
                onChange={setFilter}
              />
            </div>
          </div>

          {loadingData ? (
            <div className="py-10 text-center text-[13px] text-neutral-400">
              Loading members...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-neutral-400">
              No members match this filter.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-neutral-100">
              {filteredRows.map((row) => {
                const bday = getBirthdayInfo(row.birthDate);
                return (
                  <div
                    key={row.uid}
                    className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <img
                        src={getDiceBearUrl(row.avatarSeed)}
                        alt={row.name}
                        className="h-11 w-11 shrink-0 rounded-2xl border border-neutral-200/80 bg-[#F4F4F5]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-[14px] font-semibold text-[#111111]">
                            {row.name}
                          </p>
                          {bday.valid && bday.age !== undefined && (
                            <span className="rounded-full border border-neutral-200/70 bg-[#FAFAFA] px-2 py-0.5 text-[10.5px] font-medium tabular-nums text-neutral-500">
                              Age {bday.age}
                            </span>
                          )}
                          {row.plan === "pro" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-2 py-0.5 text-[10.5px] font-medium text-white">
                              <Crown className="h-2.5 w-2.5" strokeWidth={1.8} />
                              Pro
                            </span>
                          ) : row.proRequestedAt ? (
                            <span className="rounded-full border border-amber-300/80 bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-800">
                              Requested Pro
                            </span>
                          ) : (
                            <span className="rounded-full border border-neutral-200/80 bg-[#FAFAFA] px-2 py-0.5 text-[10.5px] font-medium text-neutral-500">
                              Free
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[12px] text-neutral-500">
                          {row.email || row.uid}
                        </p>
                        <p className="mt-1 text-[11.5px] tabular-nums text-neutral-400">
                          {row.entriesCount} days · {row.winsCount} wins · {row.goalsCount}{" "}
                          goals · {row.voiceCount} audio ({formatBytes(row.voiceBytes)}) ·
                          Active {formatRelativeDate(row.updatedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-2">
                      {row.plan === "pro" ? (
                        <SpringButton
                          variant="secondary"
                          size="xs"
                          disabled={savingUid === row.uid}
                          onClick={() =>
                            setPendingPlanChange({ row, nextPlan: "free" })
                          }
                        >
                          Switch to Free
                        </SpringButton>
                      ) : (
                        <SpringButton
                          size="xs"
                          disabled={savingUid === row.uid}
                          onClick={() =>
                            setPendingPlanChange({ row, nextPlan: "pro" })
                          }
                        >
                          <Crown className="h-3 w-3" strokeWidth={1.7} />
                          Grant Pro
                        </SpringButton>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmModal
        open={Boolean(pendingPlanChange)}
        title={
          pendingPlanChange?.nextPlan === "pro"
            ? `Upgrade ${pendingPlanChange.row.name} to Pro?`
            : `Move ${pendingPlanChange?.row.name ?? ""} to Free?`
        }
        description={
          pendingPlanChange?.nextPlan === "pro"
            ? "This immediately unlocks unlimited daily voice notes and 5-minute recordings on their account."
            : "Their existing journal entries and voice notes stay safe, while daily voice uploads return to 5/day."
        }
        confirmLabel={
          pendingPlanChange?.nextPlan === "pro" ? "Activate Pro" : "Switch to Free"
        }
        destructive={pendingPlanChange?.nextPlan === "free"}
        onCancel={() => setPendingPlanChange(null)}
        onConfirm={handleConfirmPlanChange}
      />
    </div>
  );
}
