import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "./firebase";
import { storageRepository as localRepository } from "./storage";
import type { Goal, JournalEntry, Keep27Repository, Keep27State, UserProfile, VoiceNote } from "./types";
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

async function getAuthHeaders(extra?: Record<string, string>): Promise<Record<string, string> | null> {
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

/**
 * Cloud-backed Firestore (entries, goals, profile, voice metadata) +
 * Private Vercel Blob Storage (voice audio clips via authenticated /api/voice) +
 * Per-user local cache so accounts stay strictly isolated and fast offline.
 */
export class FirestoreKeep27Repository implements Keep27Repository {
  private readonly uid: string;
  private knownEntryIds = new Set<string>();
  private knownGoalIds = new Set<string>();
  private knownVoiceIds = new Set<string>();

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
      const goals: Goal[] = goalsSnap.docs.map((d) => d.data() as Goal);
      const voiceNotes: VoiceNote[] = voicesSnap.docs
        .map((d) => d.data() as VoiceNote)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      this.knownEntryIds = new Set(entries.map((e) => e.id));
      this.knownGoalIds = new Set(goals.map((g) => g.id));
      this.knownVoiceIds = new Set(voiceNotes.map((v) => v.id));

      if (!userSnap.exists() && entries.length === 0 && goals.length === 0) {
        return null;
      }

      const authUser = getFirebaseAuth()?.currentUser;
      const data = userSnap.data() ?? {};
      const storedName = typeof data.name === "string" ? data.name.trim() : "";
      const resolvedName =
        storedName && storedName !== "Alex" && storedName !== "Friend"
          ? storedName
          : extractDisplayName(authUser?.displayName, authUser?.email) || storedName || "Friend";

      const profile: UserProfile = {
        name: resolvedName,
        avatarSeed:
          typeof data.avatarSeed === "string" && data.avatarSeed.trim()
            ? data.avatarSeed
            : resolvedName,
        birthDate: typeof data.birthDate === "string" ? data.birthDate : undefined,
        reminderEnabled: Boolean(data.reminderEnabled),
        reminderTime:
          typeof data.reminderTime === "string" && data.reminderTime
            ? data.reminderTime
            : "20:30",
        onboardingCompleted: Boolean(data.onboardingCompleted),
        plan: data.plan === "pro" ? "pro" : "free",
        proRequestedAt:
          typeof data.proRequestedAt === "string" && data.proRequestedAt
            ? data.proRequestedAt
            : undefined,
        proBillingCycle:
          data.proBillingCycle === "monthly" || data.proBillingCycle === "yearly"
            ? data.proBillingCycle
            : undefined,
        customTags:
          Array.isArray(data.customTags) && data.customTags.length > 0
            ? (data.customTags as string[])
            : [...DEFAULT_TAGS],
        installBannerDismissed: Boolean(data.installBannerDismissed),
        seeded: Boolean(data.seeded),
      };

      const state: Keep27State = {
        profile,
        entries,
        goals,
        voiceNotes,
      };

      this.saveUserCache(state);
      return state;
    } catch {
      return this.loadUserCache();
    }
  }

  async saveState(state: Keep27State): Promise<void> {
    this.saveUserCache(state);

    const db = getFirebaseDb();
    if (!db) return;

    try {
      const batch = writeBatch(db);
      const userRef = doc(db, "users", this.uid);
      // Note: `plan` is intentionally excluded here because only HQ admin may change plan tiers
      batch.set(
        userRef,
        stripUndefined({
          name: state.profile.name,
          avatarSeed: state.profile.avatarSeed,
          birthDate: state.profile.birthDate || null,
          reminderEnabled: Boolean(state.profile.reminderEnabled),
          reminderTime: state.profile.reminderTime || "20:30",
          onboardingCompleted: Boolean(state.profile.onboardingCompleted),
          proRequestedAt: state.profile.proRequestedAt || null,
          proBillingCycle: state.profile.proBillingCycle || null,
          customTags: state.profile.customTags,
          installBannerDismissed: state.profile.installBannerDismissed,
          seeded: state.profile.seeded,
          updatedAt: new Date().toISOString(),
        }),
        { merge: true }
      );

      const nextEntryIds = new Set<string>();
      for (const entry of state.entries) {
        nextEntryIds.add(entry.id);
        batch.set(
          doc(db, "users", this.uid, "entries", entry.id),
          stripUndefined(entry as unknown as Record<string, unknown>)
        );
      }
      for (const oldId of this.knownEntryIds) {
        if (!nextEntryIds.has(oldId)) {
          batch.delete(doc(db, "users", this.uid, "entries", oldId));
        }
      }
      this.knownEntryIds = nextEntryIds;

      const nextGoalIds = new Set<string>();
      for (const goal of state.goals) {
        nextGoalIds.add(goal.id);
        batch.set(
          doc(db, "users", this.uid, "goals", goal.id),
          stripUndefined(goal as unknown as Record<string, unknown>)
        );
      }
      for (const oldId of this.knownGoalIds) {
        if (!nextGoalIds.has(oldId)) {
          batch.delete(doc(db, "users", this.uid, "goals", oldId));
        }
      }
      this.knownGoalIds = nextGoalIds;

      const nextVoiceIds = new Set<string>();
      for (const vn of state.voiceNotes) {
        nextVoiceIds.add(vn.id);
        batch.set(
          doc(db, "users", this.uid, "voiceNotes", vn.id),
          stripUndefined(vn as unknown as Record<string, unknown>)
        );
      }
      for (const oldId of this.knownVoiceIds) {
        if (!nextVoiceIds.has(oldId)) {
          batch.delete(doc(db, "users", this.uid, "voiceNotes", oldId));
        }
      }
      this.knownVoiceIds = nextVoiceIds;

      await batch.commit();
    } catch {
      // Offline writes remain cached locally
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

  async patchProfile(patch: Partial<UserProfile>): Promise<void> {
    const db = getFirebaseDb();
    if (!db) return;
    await setDoc(
      doc(db, "users", this.uid),
      stripUndefined({ ...patch, updatedAt: new Date().toISOString() }),
      { merge: true }
    );
  }
}
