import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import {
  deleteObject,
  getBlob,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
} from "firebase/storage";
import { getFirebaseDb, getFirebaseStorage } from "./firebase";
import { storageRepository as localRepository } from "./storage";
import type { Goal, JournalEntry, Keep27Repository, Keep27State, UserProfile, VoiceNote } from "./types";
import { DEFAULT_TAGS } from "./utils";

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Cloud-backed Firestore + Firebase Storage repository with local IndexedDB cache
 * for instant offline reads and audio playback.
 */
export class FirestoreKeep27Repository implements Keep27Repository {
  private readonly uid: string;
  private knownEntryIds = new Set<string>();
  private knownGoalIds = new Set<string>();
  private knownVoiceIds = new Set<string>();

  constructor(uid: string) {
    this.uid = uid;
  }

  async loadState(): Promise<Keep27State | null> {
    const db = getFirebaseDb();
    if (!db) return localRepository.loadState();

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

      const data = userSnap.data() ?? {};
      const profile: UserProfile = {
        name: typeof data.name === "string" && data.name.trim() ? data.name : "Friend",
        avatarSeed:
          typeof data.avatarSeed === "string" && data.avatarSeed.trim()
            ? data.avatarSeed
            : "Soren",
        customTags:
          Array.isArray(data.customTags) && data.customTags.length > 0
            ? (data.customTags as string[])
            : [...DEFAULT_TAGS],
        installBannerDismissed: Boolean(data.installBannerDismissed),
        seeded: data.seeded !== false,
      };

      const state: Keep27State = {
        profile,
        entries,
        goals,
        voiceNotes,
      };

      // Cache locally for fast offline fallback
      void localRepository.saveState(state);
      return state;
    } catch {
      return localRepository.loadState();
    }
  }

  async saveState(state: Keep27State): Promise<void> {
    // Always persist local cache first
    await localRepository.saveState(state);

    const db = getFirebaseDb();
    if (!db) return;

    try {
      const batch = writeBatch(db);
      const userRef = doc(db, "users", this.uid);
      batch.set(
        userRef,
        stripUndefined({
          name: state.profile.name,
          avatarSeed: state.profile.avatarSeed,
          customTags: state.profile.customTags,
          installBannerDismissed: state.profile.installBannerDismissed,
          seeded: state.profile.seeded,
          updatedAt: new Date().toISOString(),
        }),
        { merge: true }
      );

      // Sync entries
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

      // Sync goals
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

      // Sync voice note metadata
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
      // Offline writes are safely kept in local IndexedDB & Firestore local persistence
    }
  }

  async saveAudioBlob(
    id: string,
    blob: Blob,
    mimeType?: string
  ): Promise<{ storagePath?: string; downloadUrl?: string }> {
    // Save locally immediately so playback is instant even offline
    await localRepository.saveAudioBlob(id, blob, mimeType);

    const storage = getFirebaseStorage();
    if (!storage) return {};

    try {
      const path = `users/${this.uid}/audio/${id}`;
      const ref = storageRef(storage, path);
      await uploadBytes(ref, blob, {
        contentType: mimeType || blob.type || "audio/webm",
      });
      const downloadUrl = await getDownloadURL(ref);
      return { storagePath: path, downloadUrl };
    } catch {
      return {};
    }
  }

  async getAudioBlob(id: string, note?: VoiceNote): Promise<Blob | null> {
    const cached = await localRepository.getAudioBlob(id, note);
    if (cached) return cached;

    const storage = getFirebaseStorage();
    if (!storage) return null;

    try {
      const path = note?.storagePath || `users/${this.uid}/audio/${id}`;
      const ref = storageRef(storage, path);
      const blob = await getBlob(ref);
      await localRepository.saveAudioBlob(id, blob, note?.mimeType);
      return blob;
    } catch {
      if (note?.downloadUrl) {
        try {
          const res = await fetch(note.downloadUrl);
          if (res.ok) {
            const blob = await res.blob();
            await localRepository.saveAudioBlob(id, blob, note.mimeType);
            return blob;
          }
        } catch {
          return null;
        }
      }
      return null;
    }
  }

  async deleteAudioBlob(id: string, storagePath?: string): Promise<void> {
    await localRepository.deleteAudioBlob(id, storagePath);

    const db = getFirebaseDb();
    if (db) {
      void deleteDoc(doc(db, "users", this.uid, "voiceNotes", id)).catch(() => {});
    }

    const storage = getFirebaseStorage();
    if (!storage) return;
    try {
      const path = storagePath || `users/${this.uid}/audio/${id}`;
      await deleteObject(storageRef(storage, path));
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
