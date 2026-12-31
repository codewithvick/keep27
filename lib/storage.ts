import type { Keep27Repository, Keep27State } from "./types";

const DB_NAME = "keep27_local_db";
const DB_VERSION = 1;
const STATE_STORE = "app_state";
const AUDIO_STORE = "audio_blobs";
const STATE_KEY = "root_v1";
const LS_BACKUP_KEY = "keep27_state_v1";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isBrowser() || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STATE_STORE)) {
        db.createObjectStore(STATE_STORE);
      }
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Failed to open IndexedDB"));
  });
}

class IndexedDBRepository implements Keep27Repository {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openDatabase();
    }
    return this.dbPromise;
  }

  async loadState(): Promise<Keep27State | null> {
    if (!isBrowser()) return null;

    try {
      const db = await this.getDb();
      const result = await new Promise<Keep27State | undefined>((resolve, reject) => {
        const tx = db.transaction(STATE_STORE, "readonly");
        const store = tx.objectStore(STATE_STORE);
        const req = store.get(STATE_KEY);
        req.onsuccess = () => resolve(req.result as Keep27State | undefined);
        req.onerror = () => reject(req.error);
      });

      if (result) return result;
    } catch {
      // Fallback to localStorage below
    }

    try {
      const raw = window.localStorage.getItem(LS_BACKUP_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as Keep27State;
    } catch {
      return null;
    }
  }

  async saveState(state: Keep27State): Promise<void> {
    if (!isBrowser()) return;

    try {
      window.localStorage.setItem(LS_BACKUP_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in backup mirror
    }

    try {
      const db = await this.getDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STATE_STORE, "readwrite");
        tx.objectStore(STATE_STORE).put(state, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // localStorage backup already saved
    }
  }

  async saveAudioBlob(
    id: string,
    blob: Blob
  ): Promise<{ storagePath?: string; downloadUrl?: string }> {
    if (!isBrowser()) return {};
    const db = await this.getDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, "readwrite");
      tx.objectStore(AUDIO_STORE).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return {};
  }

  async getAudioBlob(id: string): Promise<Blob | null> {
    if (!isBrowser()) return null;
    try {
      const db = await this.getDb();
      const blob = await new Promise<Blob | undefined>((resolve, reject) => {
        const tx = db.transaction(AUDIO_STORE, "readonly");
        const req = tx.objectStore(AUDIO_STORE).get(id);
        req.onsuccess = () => resolve(req.result as Blob | undefined);
        req.onerror = () => reject(req.error);
      });
      return blob ?? null;
    } catch {
      return null;
    }
  }

  async deleteAudioBlob(id: string): Promise<void> {
    if (!isBrowser()) return;
    try {
      const db = await this.getDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(AUDIO_STORE, "readwrite");
        tx.objectStore(AUDIO_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // No-op if already removed
    }
  }

  async clearAllAudioBlobs(): Promise<void> {
    if (!isBrowser()) return;
    try {
      const db = await this.getDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(AUDIO_STORE, "readwrite");
        tx.objectStore(AUDIO_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // No-op
    }
  }
}

/**
 * Active repository instance.
 * Swap this with a SupabaseRepository or FirebaseRepository implementing Keep27Repository
 * when adding cloud sync without touching any UI components.
 */
export const storageRepository: Keep27Repository = new IndexedDBRepository();
