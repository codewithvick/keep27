import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import { apiUrl } from "./apiOrigin";
import { getFirebaseAuth, getFirebaseDb } from "./firebase";
import { storageRepository as localRepository } from "./storage";
import type {
  EnergyLevel,
  Goal,
  JournalEntry,
  Keep27Repository,
  Keep27State,
  MoodLevel,
  UserProfile,
  VoiceNote,
} from "./types";
import { DEFAULT_TAGS, extractDisplayName } from "./utils";

const VALID_MOODS = new Set<MoodLevel>([
  "calm",
  "focused",
  "energized",
  "reflective",
  "tired",
]);

/**
 * Recursively removes `undefined` values from objects and nested arrays
 * so Firestore SDK never throws `Unsupported field value: undefined`.
 */
function deepClean(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => deepClean(item));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = deepClean(v);
      }
    }
    return out;
  }
  return value;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return deepClean(obj) as Record<string, unknown>;
}

/**
 * Merges any duplicate entries that share the same dateKey (e.g., created concurrently
 * on phone + PC while offline) so tone, energy, wins, and reflections are never hidden.
 */
function mergeEntriesByDate(entries: JournalEntry[]): JournalEntry[] {
  const byDate = new Map<string, JournalEntry>();
  const sorted = [...entries].sort((a, b) =>
    (b.updatedAt || "").localeCompare(a.updatedAt || "")
  );

  for (const entry of sorted) {
    const existing = byDate.get(entry.dateKey);
    if (!existing) {
      byDate.set(entry.dateKey, entry);
      continue;
    }

    // Prefer deterministic `entry_YYYY-MM-DD` id when present, else keep newest
    const preferredId =
      existing.id === `entry_${entry.dateKey}`
        ? existing.id
        : entry.id === `entry_${entry.dateKey}`
        ? entry.id
        : existing.id;

    const seenWinIds = new Set(existing.wins.map((w) => w.id));
    const mergedWins = [
      ...existing.wins,
      ...entry.wins.filter((w) => !seenWinIds.has(w.id)),
    ];
    const mergedTags = Array.from(new Set([...existing.tags, ...entry.tags]));
    const mergedVoices = Array.from(
      new Set([...existing.voiceNoteIds, ...entry.voiceNoteIds])
    );

    byDate.set(entry.dateKey, {
      ...existing,
      id: preferredId,
      prompt: existing.prompt || entry.prompt,
      reflection: existing.reflection.trim() ? existing.reflection : entry.reflection,
      wins: mergedWins,
      tags: mergedTags,
      voiceNoteIds: mergedVoices,
      mood: existing.mood ?? entry.mood,
      energy: existing.energy ?? entry.energy,
      isSample: Boolean(existing.isSample && entry.isSample),
    });
  }

  return Array.from(byDate.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

function sanitizeProfilePayload(profile: UserProfile): Record<string, unknown> {
  // `plan` is intentionally omitted here because only HQ admin may change plan tiers
  const safeName = (profile.name || "Friend").trim().slice(0, 80) || "Friend";
  const safeSeed = (profile.avatarSeed || safeName || "Soren").trim().slice(0, 80) || "Soren";
  return stripUndefined({
    name: safeName,
    avatarSeed: safeSeed,
    birthDate:
      profile.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.birthDate)
        ? profile.birthDate
        : null,
    reminderEnabled: Boolean(profile.reminderEnabled),
    reminderTime:
      profile.reminderTime && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(profile.reminderTime)
        ? profile.reminderTime
        : "20:30",
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    proRequestedAt: profile.proRequestedAt || null,
    proBillingCycle:
      profile.proBillingCycle === "monthly" || profile.proBillingCycle === "yearly"
        ? profile.proBillingCycle
        : null,
    customTags: (Array.isArray(profile.customTags) ? profile.customTags : [...DEFAULT_TAGS])
      .filter((t) => typeof t === "string" && t.trim().length > 0)
      .slice(0, 30),
    installBannerDismissed: Boolean(profile.installBannerDismissed),
    seeded: Boolean(profile.seeded),
  });
}

function sanitizeEntryPayload(entry: JournalEntry): Record<string, unknown> {
  const safeMood = entry.mood && VALID_MOODS.has(entry.mood) ? entry.mood : undefined;
  const safeEnergy: EnergyLevel | undefined =
    entry.energy === 1 || entry.energy === 2 || entry.energy === 3 ? entry.energy : undefined;

  return stripUndefined({
    id: entry.id.slice(0, 128),
    dateKey: entry.dateKey,
    prompt: (entry.prompt || "").slice(0, 300),
    reflection: (entry.reflection || "").slice(0, 20000),
    wins: (Array.isArray(entry.wins) ? entry.wins : []).slice(0, 100).map((w) =>
      stripUndefined({
        id: w.id,
        text: w.text,
        createdAt: w.createdAt,
        tag: w.tag ? w.tag.slice(0, 60) : undefined,
      })
    ),
    tags: (Array.isArray(entry.tags) ? entry.tags : []).slice(0, 20),
    mood: safeMood,
    energy: safeEnergy,
    voiceNoteIds: (Array.isArray(entry.voiceNoteIds) ? entry.voiceNoteIds : []).slice(0, 30),
    updatedAt: entry.updatedAt || new Date().toISOString(),
    isSample: Boolean(entry.isSample),
  });
}

function sanitizeGoalPayload(goal: Goal): Record<string, unknown> {
  const targetCount = Math.max(
    1,
    Math.min(1_000_000_000_000, Number.isFinite(goal.targetCount) ? goal.targetCount : 1)
  );
  const currentCount = Math.max(
    0,
    Math.min(1_000_000_000_000, Number.isFinite(goal.currentCount) ? goal.currentCount : 0)
  );
  return stripUndefined({
    id: goal.id.slice(0, 128),
    title: (goal.title || "Goal").trim().slice(0, 200) || "Goal",
    note: goal.note ? goal.note.slice(0, 500) : undefined,
    category:
      goal.category === "daily" || goal.category === "weekly" || goal.category === "milestone"
        ? goal.category
        : "milestone",
    frequency:
      goal.frequency === "daily" || goal.frequency === "weekly" || goal.frequency === "once"
        ? goal.frequency
        : "once",
    trackingType:
      goal.trackingType === "habit" ||
      goal.trackingType === "money" ||
      goal.trackingType === "count" ||
      goal.trackingType === "percent"
        ? goal.trackingType
        : undefined,
    currency: goal.currency ? goal.currency.slice(0, 8) : undefined,
    unit: goal.unit ? goal.unit.slice(0, 24) : undefined,
    targetCount,
    currentCount,
    completedDates: (Array.isArray(goal.completedDates) ? goal.completedDates : []).slice(0, 500),
    deadline: goal.deadline ? goal.deadline.slice(0, 64) : undefined,
    tag: goal.tag ? goal.tag.slice(0, 60) : undefined,
    status:
      goal.status === "active" || goal.status === "completed" || goal.status === "archived"
        ? goal.status
        : "active",
    createdAt: goal.createdAt || new Date().toISOString(),
    completedAt: goal.completedAt || undefined,
    isSample: Boolean(goal.isSample),
  });
}

function sanitizeVoicePayload(vn: VoiceNote): Record<string, unknown> {
  const safeMime =
    vn.mimeType && (vn.mimeType.startsWith("audio/") || vn.mimeType === "application/octet-stream")
      ? vn.mimeType.slice(0, 100)
      : "audio/wav";
  return stripUndefined({
    id: vn.id.slice(0, 128),
    dateKey: vn.dateKey,
    title: (vn.title || "Voice note").trim().slice(0, 200) || "Voice note",
    durationSec: Math.max(0, Math.min(7200, Number.isFinite(vn.durationSec) ? vn.durationSec : 1)),
    mimeType: safeMime,
    createdAt: vn.createdAt || new Date().toISOString(),
    transcript: vn.transcript ? vn.transcript.slice(0, 20000) : undefined,
    waveform: (Array.isArray(vn.waveform) ? vn.waveform : [0.3, 0.5, 0.3]).slice(0, 128),
    storagePath: vn.storagePath ? vn.storagePath.slice(0, 300) : undefined,
    downloadUrl: vn.downloadUrl ? vn.downloadUrl.slice(0, 2000) : undefined,
  });
}

async function getAuthHeaders(
  extra?: Record<string, string>
): Promise<Record<string, string> | null> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user) return null;
  try {
    const token = await user.getIdToken();
    return {
      Authorization: `Bearer ${token}`,
      ...extra,
    };
  } catch {
    return null;
  }
}

function getUserCacheKey(uid: string): string {
  return `keep27_user_cache_${uid}`;
}

function parseProfileFromFirestore(
  data: Record<string, unknown> | undefined
): UserProfile {
  const authUser = getFirebaseAuth()?.currentUser;
  const raw = data ?? {};
  const storedName = typeof raw.name === "string" ? raw.name.trim() : "";
  const resolvedName =
    storedName && storedName !== "Alex" && storedName !== "Friend"
      ? storedName
      : extractDisplayName(authUser?.displayName, authUser?.email) || storedName || "Friend";

  return {
    name: resolvedName,
    avatarSeed:
      typeof raw.avatarSeed === "string" && raw.avatarSeed.trim()
        ? raw.avatarSeed
        : resolvedName,
    birthDate: typeof raw.birthDate === "string" ? raw.birthDate : undefined,
    reminderEnabled: Boolean(raw.reminderEnabled),
    reminderTime:
      typeof raw.reminderTime === "string" && raw.reminderTime ? raw.reminderTime : "20:30",
    onboardingCompleted: Boolean(raw.onboardingCompleted),
    plan: raw.plan === "pro" ? "pro" : "free",
    proRequestedAt:
      typeof raw.proRequestedAt === "string" && raw.proRequestedAt
        ? raw.proRequestedAt
        : undefined,
    proBillingCycle:
      raw.proBillingCycle === "monthly" || raw.proBillingCycle === "yearly"
        ? raw.proBillingCycle
        : undefined,
    customTags:
      Array.isArray(raw.customTags) && raw.customTags.length > 0
        ? (raw.customTags as string[])
        : [...DEFAULT_TAGS],
    installBannerDismissed: Boolean(raw.installBannerDismissed),
    seeded: Boolean(raw.seeded),
  };
}

/**
 * Cloud-backed Firestore repository with:
 * - Schema-safe payload sanitization + recursive deepClean for every doc
 * - Isolated per-document dirty-diff writes (one error never blocks other docs)
 * - Duplicate dateKey merging so tone, energy, wins, and notes never collide across devices
 * - Real-time onSnapshot cross-device sync (guarded against echoing in-flight local writes)
 * - Private Vercel Blob Storage (/api/voice) for universal audio clips
 */
export class FirestoreKeep27Repository implements Keep27Repository {
  private readonly uid: string;
  private syncedProfileJson = "";
  private syncedEntries = new Map<string, string>();
  private syncedGoals = new Map<string, string>();
  private syncedVoices = new Map<string, string>();
  private lastKnownState: Keep27State | null = null;
  private activeSaves = 0;

  constructor(uid: string) {
    this.uid = uid;
  }

  private loadUserCache(): Keep27State | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(getUserCacheKey(this.uid));
      return raw ? (JSON.parse(raw) as Keep27State) : null;
    } catch {
      return null;
    }
  }

  private saveUserCache(state: Keep27State): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(getUserCacheKey(this.uid), JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  private recordSyncedState(state: Keep27State): void {
    this.lastKnownState = state;
    this.syncedProfileJson = JSON.stringify(sanitizeProfilePayload(state.profile));
    this.syncedEntries = new Map(
      state.entries.map((e) => [e.id, JSON.stringify(sanitizeEntryPayload(e))])
    );
    this.syncedGoals = new Map(
      state.goals.map((g) => [g.id, JSON.stringify(sanitizeGoalPayload(g))])
    );
    this.syncedVoices = new Map(
      state.voiceNotes.map((v) => [v.id, JSON.stringify(sanitizeVoicePayload(v))])
    );
  }

  async loadState(): Promise<Keep27State | null> {
    const cached = this.loadUserCache();
    const db = getFirebaseDb();
    if (!db) return cached;

    try {
      const userRef = doc(db, "users", this.uid);
      const [userSnap, entriesSnap, goalsSnap, voicesSnap] = await Promise.all([
        getDoc(userRef),
        getDocs(collection(db, "users", this.uid, "entries")),
        getDocs(collection(db, "users", this.uid, "goals")),
        getDocs(collection(db, "users", this.uid, "voiceNotes")),
      ]);

      const remoteEntries = mergeEntriesByDate(
        entriesSnap.docs.map((d) => d.data() as JournalEntry)
      );
      const remoteGoals: Goal[] = goalsSnap.docs
        .map((d) => d.data() as Goal)
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      const remoteVoices: VoiceNote[] = voicesSnap.docs
        .map((d) => d.data() as VoiceNote)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      if (!userSnap.exists() && remoteEntries.length === 0 && remoteGoals.length === 0) {
        return cached;
      }

      const profile = parseProfileFromFirestore(
        userSnap.data() as Record<string, unknown> | undefined
      );

      // Rescue any locally cached real entries/goals that failed to upload previously
      const rescuedEntries =
        remoteEntries.length === 0 && cached?.entries?.length
          ? mergeEntriesByDate(cached.entries.filter((e) => !e.isSample))
          : remoteEntries;
      const rescuedGoals =
        remoteGoals.length === 0 && cached?.goals?.length
          ? cached.goals.filter((g) => !g.isSample)
          : remoteGoals;

      const remoteSnapshotState: Keep27State = {
        profile,
        entries: remoteEntries,
        goals: remoteGoals,
        voiceNotes: remoteVoices,
      };
      this.recordSyncedState(remoteSnapshotState);

      const finalState: Keep27State = {
        profile,
        entries: rescuedEntries,
        goals: rescuedGoals,
        voiceNotes: remoteVoices,
      };

      this.lastKnownState = finalState;
      this.saveUserCache(finalState);

      if (rescuedEntries.length > remoteEntries.length || rescuedGoals.length > remoteGoals.length) {
        void this.saveState(finalState);
      }

      return finalState;
    } catch {
      return cached;
    }
  }

  subscribeState = (onChange: (state: Keep27State) => void): (() => void) => {
    const db = getFirebaseDb();
    if (!db) return () => {};

    let latestProfile: UserProfile | null = this.lastKnownState?.profile ?? null;
    let latestEntries: JournalEntry[] = this.lastKnownState?.entries ?? [];
    let latestGoals: Goal[] = this.lastKnownState?.goals ?? [];
    let latestVoices: VoiceNote[] = this.lastKnownState?.voiceNotes ?? [];
    const initialized = {
      profile: Boolean(latestProfile),
      entries: Boolean(this.lastKnownState),
      goals: Boolean(this.lastKnownState),
      voices: Boolean(this.lastKnownState),
    };

    const emitIfReady = () => {
      if (
        this.activeSaves > 0 ||
        !initialized.profile ||
        !initialized.entries ||
        !initialized.goals ||
        !initialized.voices ||
        !latestProfile
      ) {
        return;
      }
      const next: Keep27State = {
        profile: latestProfile,
        entries: latestEntries,
        goals: latestGoals,
        voiceNotes: latestVoices,
      };
      this.recordSyncedState(next);
      this.saveUserCache(next);
      onChange(next);
    };

    const unsubProfile = onSnapshot(
      doc(db, "users", this.uid),
      (snap) => {
        if (snap.metadata.hasPendingWrites) return;
        if (snap.exists()) {
          latestProfile = parseProfileFromFirestore(snap.data() as Record<string, unknown>);
          initialized.profile = true;
          emitIfReady();
        }
      },
      () => {}
    );

    const unsubEntries = onSnapshot(
      collection(db, "users", this.uid, "entries"),
      (snap) => {
        if (snap.metadata.hasPendingWrites) return;
        latestEntries = mergeEntriesByDate(
          snap.docs.map((d) => d.data() as JournalEntry)
        );
        initialized.entries = true;
        emitIfReady();
      },
      () => {}
    );

    const unsubGoals = onSnapshot(
      collection(db, "users", this.uid, "goals"),
      (snap) => {
        if (snap.metadata.hasPendingWrites) return;
        latestGoals = snap.docs
          .map((d) => d.data() as Goal)
          .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
        initialized.goals = true;
        emitIfReady();
      },
      () => {}
    );

    const unsubVoices = onSnapshot(
      collection(db, "users", this.uid, "voiceNotes"),
      (snap) => {
        if (snap.metadata.hasPendingWrites) return;
        latestVoices = snap.docs
          .map((d) => d.data() as VoiceNote)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        initialized.voices = true;
        emitIfReady();
      },
      () => {}
    );

    return () => {
      unsubProfile();
      unsubEntries();
      unsubGoals();
      unsubVoices();
    };
  };

  async saveState(state: Keep27State): Promise<void> {
    this.lastKnownState = state;
    this.saveUserCache(state);

    const db = getFirebaseDb();
    if (!db) return;

    this.activeSaves += 1;
    try {
      const tasks: Array<Promise<void>> = [];

      const runIsolated = (label: string, fn: () => Promise<void>) => {
        tasks.push(
          (async () => {
            try {
              await fn();
            } catch (err) {
              console.error(`[keep27 sync] failed to write ${label}:`, err);
            }
          })()
        );
      };

      // 1. Profile (write only if changed)
      const profilePayload = sanitizeProfilePayload(state.profile);
      const profileJson = JSON.stringify(profilePayload);
      if (profileJson !== this.syncedProfileJson) {
        runIsolated("profile", async () => {
          await setDoc(
            doc(db, "users", this.uid),
            { ...profilePayload, updatedAt: new Date().toISOString() },
            { merge: true }
          );
          this.syncedProfileJson = profileJson;
        });
      }

      // 2. Entries (tone, energy, wins, reflection, tags — sanitized & isolated)
      const nextEntryIds = new Set<string>();
      for (const entry of state.entries) {
        nextEntryIds.add(entry.id);
        const payload = sanitizeEntryPayload(entry);
        const json = JSON.stringify(payload);
        if (this.syncedEntries.get(entry.id) !== json) {
          runIsolated(`entry/${entry.id}`, async () => {
            await setDoc(doc(db, "users", this.uid, "entries", entry.id), payload);
            this.syncedEntries.set(entry.id, json);
          });
        }
      }
      for (const oldId of Array.from(this.syncedEntries.keys())) {
        if (!nextEntryIds.has(oldId)) {
          runIsolated(`delete entry/${oldId}`, async () => {
            await deleteDoc(doc(db, "users", this.uid, "entries", oldId));
            this.syncedEntries.delete(oldId);
          });
        }
      }

      // 3. Goals (habits, money, count, percent — sanitized & isolated)
      const nextGoalIds = new Set<string>();
      for (const goal of state.goals) {
        nextGoalIds.add(goal.id);
        const payload = sanitizeGoalPayload(goal);
        const json = JSON.stringify(payload);
        if (this.syncedGoals.get(goal.id) !== json) {
          runIsolated(`goal/${goal.id}`, async () => {
            await setDoc(doc(db, "users", this.uid, "goals", goal.id), payload);
            this.syncedGoals.set(goal.id, json);
          });
        }
      }
      for (const oldId of Array.from(this.syncedGoals.keys())) {
        if (!nextGoalIds.has(oldId)) {
          runIsolated(`delete goal/${oldId}`, async () => {
            await deleteDoc(doc(db, "users", this.uid, "goals", oldId));
            this.syncedGoals.delete(oldId);
          });
        }
      }

      // 4. Voice notes (metadata + transcripts — sanitized & isolated)
      const nextVoiceIds = new Set<string>();
      for (const vn of state.voiceNotes) {
        nextVoiceIds.add(vn.id);
        const payload = sanitizeVoicePayload(vn);
        const json = JSON.stringify(payload);
        if (this.syncedVoices.get(vn.id) !== json) {
          runIsolated(`voiceNote/${vn.id}`, async () => {
            await setDoc(doc(db, "users", this.uid, "voiceNotes", vn.id), payload);
            this.syncedVoices.set(vn.id, json);
          });
        }
      }
      for (const oldId of Array.from(this.syncedVoices.keys())) {
        if (!nextVoiceIds.has(oldId)) {
          runIsolated(`delete voiceNote/${oldId}`, async () => {
            await deleteDoc(doc(db, "users", this.uid, "voiceNotes", oldId));
            this.syncedVoices.delete(oldId);
          });
        }
      }

      if (tasks.length > 0) {
        await Promise.all(tasks);
      }
    } finally {
      this.activeSaves = Math.max(0, this.activeSaves - 1);
    }
  }

  async saveAudioBlob(
    id: string,
    blob: Blob,
    mimeType?: string
  ): Promise<{ storagePath?: string; downloadUrl?: string }> {
    await localRepository.saveAudioBlob(id, blob, mimeType);

    const headers = await getAuthHeaders({
      "Content-Type": mimeType || blob.type || "audio/webm",
    });
    if (!headers) return {};

    try {
      const res = await fetch(apiUrl(`/api/voice?id=${encodeURIComponent(id)}`), {
        method: "POST",
        headers,
        body: blob,
      });
      if (!res.ok) return {};
      const data = (await res.json()) as { storagePath?: string };
      return {
        storagePath: data.storagePath || `users/${this.uid}/audio/${id}`,
      };
    } catch {
      return {};
    }
  }

  async getAudioBlob(id: string, note?: VoiceNote): Promise<Blob | null> {
    const cached = await localRepository.getAudioBlob(id, note);
    if (cached) return cached;

    const headers = await getAuthHeaders();
    if (!headers) return null;

    try {
      const res = await fetch(apiUrl(`/api/voice?id=${encodeURIComponent(id)}`), {
        method: "GET",
        headers,
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      await localRepository.saveAudioBlob(id, blob, note?.mimeType);
      return blob;
    } catch {
      return null;
    }
  }

  async deleteAudioBlob(id: string, storagePath?: string): Promise<void> {
    await localRepository.deleteAudioBlob(id, storagePath);

    const db = getFirebaseDb();
    if (db) {
      void deleteDoc(doc(db, "users", this.uid, "voiceNotes", id)).catch(() => {});
    }

    const headers = await getAuthHeaders();
    if (!headers) return;

    try {
      await fetch(apiUrl(`/api/voice?id=${encodeURIComponent(id)}`), {
        method: "DELETE",
        headers,
      });
    } catch {
      // Already removed or offline
    }
  }

  async clearAllAudioBlobs(): Promise<void> {
    await localRepository.clearAllAudioBlobs();
  }
}
