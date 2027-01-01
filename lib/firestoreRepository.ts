import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "./firebase";
import { storageRepository as localRepository } from "./storage";
import type {
  Goal,
  JournalEntry,
  Keep27Repository,
  Keep27State,
  UserProfile,
  VoiceNote,
} from "./types";
import { DEFAULT_TAGS, extractDisplayName } from "./utils";

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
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

function buildProfilePayload(profile: UserProfile): Record<string, unknown> {
  // `plan` is intentionally omitted here because only HQ admin may change plan tiers
  return stripUndefined({
    name: profile.name,
    avatarSeed: profile.avatarSeed,
    birthDate: profile.birthDate || null,
    reminderEnabled: Boolean(profile.reminderEnabled),
    reminderTime: profile.reminderTime || "20:30",
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    proRequestedAt: profile.proRequestedAt || null,
    proBillingCycle: profile.proBillingCycle || null,
    customTags: profile.customTags,
    installBannerDismissed: profile.installBannerDismissed,
    seeded: profile.seeded,
  });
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
 * Cloud-backed Firestore with:
 * - Isolated per-document dirty-diff writes (one bad doc never blocks other goals/entries,
 *   and cuts Firestore writes by 20-30x!)
 * - Real-time onSnapshot cross-device sync (phone <-> PC stays live automatically)
 * - Private Vercel Blob Storage (/api/voice) for universal audio clips
 * - Per-user localStorage cache for instant offline load
 */
export class FirestoreKeep27Repository implements Keep27Repository {
  private readonly uid: string;
  private syncedProfileJson = "";
  private syncedEntries = new Map<string, string>();
  private syncedGoals = new Map<string, string>();
  private syncedVoices = new Map<string, string>();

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
    this.syncedProfileJson = JSON.stringify(buildProfilePayload(state.profile));
    this.syncedEntries = new Map(
      state.entries.map((e) => [e.id, JSON.stringify(stripUndefined(e as unknown as Record<string, unknown>))])
    );
    this.syncedGoals = new Map(
      state.goals.map((g) => [g.id, JSON.stringify(stripUndefined(g as unknown as Record<string, unknown>))])
    );
    this.syncedVoices = new Map(
      state.voiceNotes.map((v) => [v.id, JSON.stringify(stripUndefined(v as unknown as Record<string, unknown>))])
    );
  }

  async loadState(): Promise<Keep27State | null> {
    const db = getFirebaseDb();
    if (!db) return this.loadUserCache();

    try {
      const userRef = doc(db, "users", this.uid);
      const [userSnap, entriesSnap, goalsSnap, voicesSnap] = await Promise.all([
        getDoc(userRef),
        getDocs(collection(db, "users", this.uid, "entries")),
        getDocs(collection(db, "users", this.uid, "goals")),
        getDocs(collection(db, "users", this.uid, "voiceNotes")),
      ]);

      const entries: JournalEntry[] = entriesSnap.docs
        .map((d) => d.data() as JournalEntry)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      const goals: Goal[] = goalsSnap.docs
        .map((d) => d.data() as Goal)
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      const voiceNotes: VoiceNote[] = voicesSnap.docs
        .map((d) => d.data() as VoiceNote)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      if (!userSnap.exists() && entries.length === 0 && goals.length === 0) {
        return null;
      }

      const state: Keep27State = {
        profile: parseProfileFromFirestore(userSnap.data() as Record<string, unknown> | undefined),
        entries,
        goals,
        voiceNotes,
      };

      this.recordSyncedState(state);
      this.saveUserCache(state);
      return state;
    } catch {
      return this.loadUserCache();
    }
  }

  subscribeState = (onChange: (state: Keep27State) => void): (() => void) => {
    const db = getFirebaseDb();
    if (!db) return () => {};

    let latestProfile: UserProfile | null = null;
    let latestEntries: JournalEntry[] | null = null;
    let latestGoals: Goal[] | null = null;
    let latestVoices: VoiceNote[] | null = null;
    const initialized = { profile: false, entries: false, goals: false, voices: false };

    const emitIfReady = () => {
      if (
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
        entries: latestEntries ?? [],
        goals: latestGoals ?? [],
        voiceNotes: latestVoices ?? [],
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
        latestEntries = snap.docs
          .map((d) => d.data() as JournalEntry)
          .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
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
  }

  async saveState(state: Keep27State): Promise<void> {
    this.saveUserCache(state);

    const db = getFirebaseDb();
    if (!db) return;

    const tasks: Array<Promise<void>> = [];

    // 1. Profile (write only if changed)
    const profilePayload = buildProfilePayload(state.profile);
    const profileJson = JSON.stringify(profilePayload);
    if (profileJson !== this.syncedProfileJson) {
      tasks.push(
        setDoc(
          doc(db, "users", this.uid),
          { ...profilePayload, updatedAt: new Date().toISOString() },
          { merge: true }
        ).then(() => {
          this.syncedProfileJson = profileJson;
        })
      );
    }

    // 2. Entries (dirty-diff isolated writes & deletes)
    const nextEntryIds = new Set<string>();
    for (const entry of state.entries) {
      nextEntryIds.add(entry.id);
      const payload = stripUndefined(entry as unknown as Record<string, unknown>);
      const json = JSON.stringify(payload);
      if (this.syncedEntries.get(entry.id) !== json) {
        tasks.push(
          setDoc(doc(db, "users", this.uid, "entries", entry.id), payload).then(() => {
            this.syncedEntries.set(entry.id, json);
          })
        );
      }
    }
    for (const oldId of Array.from(this.syncedEntries.keys())) {
      if (!nextEntryIds.has(oldId)) {
        tasks.push(
          deleteDoc(doc(db, "users", this.uid, "entries", oldId)).then(() => {
            this.syncedEntries.delete(oldId);
          })
        );
      }
    }

    // 3. Goals (dirty-diff isolated writes & deletes)
    const nextGoalIds = new Set<string>();
    for (const goal of state.goals) {
      nextGoalIds.add(goal.id);
      const payload = stripUndefined(goal as unknown as Record<string, unknown>);
      const json = JSON.stringify(payload);
      if (this.syncedGoals.get(goal.id) !== json) {
        tasks.push(
          setDoc(doc(db, "users", this.uid, "goals", goal.id), payload).then(() => {
            this.syncedGoals.set(goal.id, json);
          })
        );
      }
    }
    for (const oldId of Array.from(this.syncedGoals.keys())) {
      if (!nextGoalIds.has(oldId)) {
        tasks.push(
          deleteDoc(doc(db, "users", this.uid, "goals", oldId)).then(() => {
            this.syncedGoals.delete(oldId);
          })
        );
      }
    }

    // 4. Voice notes (dirty-diff isolated writes & deletes)
    const nextVoiceIds = new Set<string>();
    for (const vn of state.voiceNotes) {
      nextVoiceIds.add(vn.id);
      const payload = stripUndefined(vn as unknown as Record<string, unknown>);
      const json = JSON.stringify(payload);
      if (this.syncedVoices.get(vn.id) !== json) {
        tasks.push(
          setDoc(doc(db, "users", this.uid, "voiceNotes", vn.id), payload).then(() => {
            this.syncedVoices.set(vn.id, json);
          })
        );
      }
    }
    for (const oldId of Array.from(this.syncedVoices.keys())) {
      if (!nextVoiceIds.has(oldId)) {
        tasks.push(
          deleteDoc(doc(db, "users", this.uid, "voiceNotes", oldId)).then(() => {
            this.syncedVoices.delete(oldId);
          })
        );
      }
    }

    if (tasks.length > 0) {
      await Promise.allSettled(tasks);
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
      const res = await fetch(`/api/voice?id=${encodeURIComponent(id)}`, {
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
      const res = await fetch(`/api/voice?id=${encodeURIComponent(id)}`, {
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
      await fetch(`/api/voice?id=${encodeURIComponent(id)}`, {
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
