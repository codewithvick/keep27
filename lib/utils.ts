import type { Goal, GoalTrackingType, JournalEntry } from "./types";

export const DEFAULT_TAGS = ["Work", "Health", "Learning", "Personal"] as const;

export const HQ_ADMIN_EMAIL = "kingsleyv350@gmail.com";

export function isHqAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === HQ_ADMIN_EMAIL);
}

export const MAX_DAILY_VOICE_NOTES = 5;
export const PRO_DAILY_VOICE_NOTES = 50;
export const MAX_VOICE_DURATION_SEC = 120; // 2 minutes max per clip on Free
export const PRO_VOICE_DURATION_SEC = 300; // 5 minutes max per clip on Pro

export const AVATAR_SEEDS = [
  "Aria",
  "Soren",
  "Milo",
  "Nora",
  "Theo",
  "Lina",
  "Jude",
  "Kira",
  "Ezra",
  "Cleo",
  "Rowan",
  "Vera",
] as const;

export const REFLECTION_PROMPTS = [
  "What quiet moment made today feel worthwhile?",
  "What moved the needle most today, even by a millimeter?",
  "What did you learn or unlearn over the last 24 hours?",
  "Which habit felt effortless today, and which asked for patience?",
  "What is one thing from today you want your future self to remember?",
  "Where did your attention go today—and did it match what matters?",
  "What small friction did you overcome without making a fuss?",
  "If today had a one-line chapter title, what would it be?",
] as const;

export function getDiceBearUrl(seed: string): string {
  const clean = encodeURIComponent(seed.trim() || "keep27");
  return `https://api.dicebear.com/9.x/notionists/svg?seed=${clean}&backgroundColor=f4f4f5`;
}

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getOffsetDateKey(daysAgo: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return toDateKey(d);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function formatHeaderDate(date: Date = new Date()): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

export function formatEntryDateHeading(dateKey: string): {
  primary: string;
  secondary: string;
  isToday: boolean;
  isYesterday: boolean;
} {
  const today = toDateKey();
  const yesterday = getOffsetDateKey(1);
  const parsed = parseDateKey(dateKey);

  const formatted = parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  if (dateKey === today) {
    return { primary: "Today", secondary: formatted, isToday: true, isYesterday: false };
  }
  if (dateKey === yesterday) {
    return { primary: "Yesterday", secondary: formatted, isToday: false, isYesterday: true };
  }
  return {
    primary: parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    secondary: parsed.toLocaleDateString("en-US", { weekday: "long", year: "numeric" }),
    isToday: false,
    isYesterday: false,
  };
}

export function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getPromptForDate(dateKey: string): string {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return REFLECTION_PROMPTS[hash % REFLECTION_PROMPTS.length];
}

export function getEffectiveTrackingType(goal: Goal): GoalTrackingType {
  if (goal.trackingType) return goal.trackingType;
  return goal.frequency === "daily" ? "habit" : "count";
}

export function formatGoalNumber(value: number, compact = false): string {
  const clean = Number.isFinite(value) ? value : 0;
  if (compact) {
    const abs = Math.abs(clean);
    if (abs >= 1_000_000_000) {
      return `${Number((clean / 1_000_000_000).toFixed(1))}B`;
    }
    if (abs >= 1_000_000) {
      return `${Number((clean / 1_000_000).toFixed(1))}M`;
    }
    if (abs >= 10_000) {
      return `${Number((clean / 1_000).toFixed(1))}k`;
    }
  }
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(clean);
}

export function formatGoalAmount(goal: Goal, value: number, compact = false): string {
  const type = getEffectiveTrackingType(goal);
  if (type === "money") {
    const sym = goal.currency || "$";
    return `${sym}${formatGoalNumber(value, compact)}`;
  }
  if (type === "percent") {
    return `${Math.round(value)}%`;
  }
  const num = formatGoalNumber(value, compact);
  return goal.unit ? `${num} ${goal.unit}` : num;
}

function roundNiceStep(raw: number): number {
  if (raw <= 1) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const scaled = raw / pow;
  if (scaled < 1.5) return pow;
  if (scaled < 3.5) return 2 * pow;
  if (scaled < 7.5) return 5 * pow;
  return 10 * pow;
}

export function getGoalQuickSteps(goal: Goal): number[] {
  const type = getEffectiveTrackingType(goal);
  if (type === "percent") return [5, 10, 25];
  const target = Math.max(1, goal.targetCount);
  if (target <= 5) return [1];
  if (target <= 20) return [1, 2, 5];
  if (target <= 100) return [1, 5, 10];
  const s1 = roundNiceStep(target * 0.01);
  const s2 = roundNiceStep(target * 0.05);
  const s3 = roundNiceStep(target * 0.1);
  return Array.from(new Set([s1, s2, s3])).sort((a, b) => a - b);
}

export function parseNumericInput(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Smartly detects money targets written in natural titles like "Make $100k" or "Save ₦5,000,000".
 */
export function detectGoalDefaultsFromTitle(title: string): {
  trackingType?: GoalTrackingType;
  currency?: string;
  targetCount?: number;
} {
  const moneyMatch = title.match(/([$₦£€])\s*(\d+(?:[.,]\d+)?)\s*([kKmMbB])?/);
  if (!moneyMatch) return {};
  const currency = moneyMatch[1];
  const numStr = moneyMatch[2].replace(/,/g, "");
  const suffix = (moneyMatch[3] || "").toLowerCase();
  let amount = parseFloat(numStr);
  if (!Number.isFinite(amount) || amount <= 0) return {};
  if (suffix === "k") amount *= 1_000;
  else if (suffix === "m") amount *= 1_000_000;
  else if (suffix === "b") amount *= 1_000_000_000;
  amount = Math.min(1_000_000_000_000, Math.round(amount));
  if (amount < 1) return {};
  return {
    trackingType: "money",
    currency,
    targetCount: amount,
  };
}

export function isGoalDoneToday(goal: Goal, todayKey: string = toDateKey()): boolean {
  if (goal.status === "completed") return true;
  if (getEffectiveTrackingType(goal) === "habit") {
    return goal.completedDates.includes(todayKey);
  }
  return goal.currentCount >= goal.targetCount;
}

export function getGoalProgress(goal: Goal, todayKey: string = toDateKey()): {
  current: number;
  target: number;
  ratio: number;
  label: string;
  compactLabel: string;
  remainingLabel?: string;
} {
  const type = getEffectiveTrackingType(goal);
  if (type === "habit") {
    const doneToday = goal.completedDates.includes(todayKey) ? 1 : 0;
    const recentStreak = computeDatesStreak(goal.completedDates, todayKey);
    const label =
      recentStreak > 0 ? `${recentStreak}d streak` : doneToday ? "Done today" : "Not yet";
    return {
      current: doneToday,
      target: 1,
      ratio: doneToday,
      label,
      compactLabel: label,
    };
  }

  const target = type === "percent" ? 100 : Math.max(1, goal.targetCount);
  const current = Math.min(target, Math.max(0, goal.currentCount));
  const remaining = Math.max(0, target - current);
  const ratio = Math.min(1, current / target);

  if (type === "percent") {
    return {
      current,
      target: 100,
      ratio,
      label: `${Math.round(current)}% complete`,
      compactLabel: `${Math.round(current)}%`,
      remainingLabel: remaining > 0 ? `${Math.round(remaining)}% left` : "Completed",
    };
  }

  const fullCurrent = formatGoalAmount(goal, current, false);
  const fullTarget = formatGoalAmount(goal, target, false);
  const compactCurrent = formatGoalAmount(goal, current, true);
  const compactTarget = formatGoalAmount(goal, target, true);

  return {
    current,
    target,
    ratio,
    label: `${fullCurrent} / ${fullTarget}`,
    compactLabel: `${compactCurrent} / ${compactTarget}`,
    remainingLabel:
      remaining > 0 ? `${formatGoalAmount(goal, remaining, true)} to go` : "Target reached",
  };
}

export function computeDatesStreak(dateKeys: string[], referenceKey: string = toDateKey()): number {
  const unique = new Set(dateKeys);
  if (unique.size === 0) return 0;

  let streak = 0;
  const startOffset = unique.has(referenceKey) ? 0 : 1;

  for (let offset = startOffset; offset < 365; offset++) {
    const key = getOffsetDateKey(offset);
    if (unique.has(key)) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export function computeOverallStreak(entries: JournalEntry[], goals: Goal[]): number {
  const activeDates = new Set<string>();
  for (const entry of entries) {
    const hasActivity =
      entry.wins.length > 0 ||
      entry.reflection.trim().length > 0 ||
      entry.voiceNoteIds.length > 0 ||
      Boolean(entry.mood);
    if (hasActivity) {
      activeDates.add(entry.dateKey);
    }
  }
  for (const goal of goals) {
    for (const d of goal.completedDates) {
      activeDates.add(d);
    }
  }
  return computeDatesStreak(Array.from(activeDates));
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function extractDisplayName(
  displayName?: string | null,
  email?: string | null
): string {
  const cleaned = displayName?.trim();
  if (cleaned) {
    return cleaned.split(/\s+/)[0] || cleaned;
  }
  if (email && email.includes("@")) {
    const prefix = email.split("@")[0].replace(/[._-]+/g, " ").trim();
    if (prefix) {
      return prefix.charAt(0).toUpperCase() + prefix.slice(1);
    }
  }
  return "Friend";
}

export function getBirthdayInfo(birthDate?: string): {
  valid: boolean;
  isToday: boolean;
  daysUntil: number;
  age?: number;
  turningAge?: number;
  formattedDate?: string;
} {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return { valid: false, isToday: false, daysUntil: -1 };
  }
  const [y, m, d] = birthDate.split("-").map(Number);
  if (!y || !m || !d) return { valid: false, isToday: false, daysUntil: -1 };

  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const birthMid = new Date(y, m - 1, d);
  const isToday = now.getMonth() + 1 === m && now.getDate() === d;

  let age: number | undefined;
  if (y > 1900 && birthMid <= todayMid) {
    let computed = now.getFullYear() - y;
    const hadBirthday =
      now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
    if (!hadBirthday) computed -= 1;
    if (computed >= 0) age = computed;
  }

  let nextBday = new Date(now.getFullYear(), m - 1, d);
  if (nextBday < todayMid) {
    nextBday = new Date(now.getFullYear() + 1, m - 1, d);
  }
  const diffMs = nextBday.getTime() - todayMid.getTime();
  const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const turningAge =
    y > 1900 && y <= now.getFullYear() ? nextBday.getFullYear() - y : undefined;

  const formattedDate = new Date(2000, m - 1, d).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
  });

  return {
    valid: true,
    isToday,
    daysUntil,
    age,
    turningAge,
    formattedDate,
  };
}

