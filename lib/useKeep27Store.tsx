"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createSampleState } from "./sampleData";
import { storageRepository as localRepository } from "./storage";
import { FirestoreKeep27Repository } from "./firestoreRepository";
import { ensureUniversalAudioBlob } from "./audioFormat";
import { useAuth } from "./useAuth";
import type {
  EnergyLevel,
  Goal,
  GoalCategory,
  GoalFrequency,
  GoalStatus,
  GoalTrackingType,
  JournalEntry,
  Keep27Repository,
  Keep27State,
  MoodLevel,
  UserProfile,
  VoiceNote,
} from "./types";
import {
  DEFAULT_TAGS,
  computeOverallStreak,
  createId,
  extractDisplayName,
  getBirthdayInfo,
  getEffectiveTrackingType,
  getPromptForDate,
  toDateKey,
} from "./utils";

interface NewGoalInput {
  title: string;
  note?: string;
  category: GoalCategory;
  frequency: GoalFrequency;
  trackingType?: GoalTrackingType;
  currency?: string;
  unit?: string;
  targetCount: number;
  deadline?: string;
  tag?: string;
}

interface SaveJournalInput {
  dateKey: string;
  prompt: string;
  reflection: string;
  tags: string[];
  wins?: Array<{ id: string; text: string; createdAt: string; tag?: string }>;
  mood?: MoodLevel;
  energy?: EnergyLevel;
}

interface AddVoiceNoteInput {
  dateKey: string;
  title: string;
  durationSec: number;
  mimeType: string;
  blob: Blob;
  transcript?: string;
  waveform: number[];
}

interface Keep27ContextValue {
  state: Keep27State;
  hydrated: boolean;
  syncMode: "cloud" | "local";
  todayKey: string;
  todayEntry: JournalEntry | undefined;
  streak: number;
  hasSampleData: boolean;
  allTags: string[];

  addWin: (text: string, dateKey?: string, tag?: string) => void;
  updateWin: (dateKey: string, winId: string, text: string, tag?: string) => void;
  deleteWin: (dateKey: string, winId: string) => void;

  saveJournalEntry: (input: SaveJournalInput) => JournalEntry;
  deleteJournalEntry: (entryId: string) => Promise<void>;
  setTodayMood: (mood: MoodLevel) => void;
  setTodayEnergy: (energy: EnergyLevel) => void;

  addVoiceNote: (input: AddVoiceNoteInput) => Promise<VoiceNote>;
  updateVoiceNoteTranscript: (voiceNoteId: string, transcript: string) => void;
  deleteVoiceNote: (voiceNoteId: string) => Promise<void>;
  getVoiceNoteBlob: (voiceNoteId: string) => Promise<Blob | null>;

  addGoal: (input: NewGoalInput) => Goal;
  updateGoal: (goalId: string, patch: Partial<Goal>) => void;
  toggleDailyGoal: (goalId: string, dateKey?: string) => boolean;
  incrementGoal: (goalId: string, delta?: number) => boolean;
  setGoalProgress: (goalId: string, nextValue: number) => boolean;
  setGoalStatus: (goalId: string, status: GoalStatus) => void;
  deleteGoal: (goalId: string) => void;

  updateProfile: (patch: Partial<UserProfile>) => void;
  addCustomTag: (tag: string) => void;
  clearSampleData: () => Promise<void>;
  restoreSampleData: () => void;
  exportDataJson: () => string;
}

const Keep27Context = createContext<Keep27ContextValue | null>(null);

function createCleanState(name: string = "Friend", avatarSeed?: string): Keep27State {
  return {
    profile: {
      name,
      avatarSeed: avatarSeed || name || "Soren",
      reminderEnabled: false,
      reminderTime: "20:30",
      customTags: [...DEFAULT_TAGS],
      installBannerDismissed: false,
      seeded: false,
    },
    entries: [],
    goals: [],
    voiceNotes: [],
  };
}

function ensureEntryForDate(entries: JournalEntry[], dateKey: string): [JournalEntry, JournalEntry[]] {
  const existing = entries.find((e) => e.dateKey === dateKey);
  if (existing) return [existing, entries];
  const created: JournalEntry = {
    id: `entry_${dateKey}`,
    dateKey,
    prompt: getPromptForDate(dateKey),
    reflection: "",
    wins: [],
    tags: [],
    voiceNoteIds: [],
    updatedAt: new Date().toISOString(),
  };
  return [created, [created, ...entries]];
}

export function Keep27Provider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading, configured } = useAuth();
  const [state, setState] = useState<Keep27State>(() => createCleanState(""));
  const [hydrated, setHydrated] = useState(false);
  const saveTimerRef = useRef<number | null>(null);
  const skipNextSaveRef = useRef(false);
  const hasPendingDebounceRef = useRef(false);
  const repoRef = useRef<Keep27Repository>(localRepository);

  const [todayKey, setTodayKey] = useState<string>(() => toDateKey());
  const syncMode: "cloud" | "local" = user ? "cloud" : "local";

  // Keep todayKey live across midnight or when returning to an open PWA tab
  useEffect(() => {
    const refreshToday = () => {
      const next = toDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    };
    const interval = window.setInterval(refreshToday, 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshToday();
    };
    window.addEventListener("focus", refreshToday);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshToday);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Load clean real user state when authenticated; never inject fake "Alex" or sample streaks for signed-up users
  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setHydrated(false);

    const activeRepo: Keep27Repository = user
      ? new FirestoreKeep27Repository(user.uid)
      : localRepository;
    repoRef.current = activeRepo;

    activeRepo
      .loadState()
      .then((loaded) => {
        if (!active) return;

        if (user) {
          const realName = extractDisplayName(user.displayName, user.email);
          if (loaded && loaded.profile) {
            const loadedName = loaded.profile.name?.trim();
            const bestName =
              loadedName && loadedName !== "Alex" && loadedName !== "Friend"
                ? loadedName
                : realName;

            // Automatically strip any accidentally seeded sample rows from a signed-up user's fresh account
            const cleanEntries = (Array.isArray(loaded.entries) ? loaded.entries : []).filter(
              (e) => !e.isSample
            );
            const cleanGoals = (Array.isArray(loaded.goals) ? loaded.goals : []).filter(
              (g) => !g.isSample
            );

            setState({
              profile: {
                ...loaded.profile,
                name: bestName,
                avatarSeed: loaded.profile.avatarSeed || bestName,
                reminderTime: loaded.profile.reminderTime || "20:30",
                customTags:
                  loaded.profile.customTags?.length > 0
                    ? loaded.profile.customTags
                    : [...DEFAULT_TAGS],
                seeded: false,
              },
              entries: cleanEntries,
              goals: cleanGoals,
              voiceNotes: Array.isArray(loaded.voiceNotes) ? loaded.voiceNotes : [],
            });
          } else {
            const fresh = createCleanState(realName, realName);
            setState(fresh);
            void activeRepo.saveState(fresh);
          }
        } else if (!configured) {
          // Local-only mode when Firebase env vars aren't configured
          if (loaded && loaded.profile) {
            setState({
              profile: {
                ...loaded.profile,
                customTags:
                  loaded.profile.customTags?.length > 0
                    ? loaded.profile.customTags
                    : [...DEFAULT_TAGS],
              },
              entries: Array.isArray(loaded.entries) ? loaded.entries : [],
              goals: Array.isArray(loaded.goals) ? loaded.goals : [],
              voiceNotes: Array.isArray(loaded.voiceNotes) ? loaded.voiceNotes : [],
            });
          } else {
            const fresh = createCleanState("Friend", "Soren");
            setState(fresh);
            void activeRepo.saveState(fresh);
          }
        } else {
          setState(createCleanState(""));
        }

        setHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        if (user) {
          const realName = extractDisplayName(user.displayName, user.email);
          setState(createCleanState(realName, realName));
        }
        setHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [user, authLoading, configured]);

  // Real-time cross-device cloud sync listener (Phone <-> PC stays live without refresh)
  useEffect(() => {
    if (!hydrated || !user) return;
    const repo = repoRef.current;
    if (!repo.subscribeState) return;

    const unsubscribe = repo.subscribeState((remote) => {
      // Never let an earlier server ack clobber a brand-new local tap still inside its debounce window
      if (hasPendingDebounceRef.current) return;
      const realName = extractDisplayName(user.displayName, user.email);
      const loadedName = remote.profile.name?.trim();
      const bestName =
        loadedName && loadedName !== "Alex" && loadedName !== "Friend"
          ? loadedName
          : realName;

      skipNextSaveRef.current = true;
      setState({
        profile: {
          ...remote.profile,
          name: bestName,
          avatarSeed: remote.profile.avatarSeed || bestName,
          reminderTime: remote.profile.reminderTime || "20:30",
          customTags:
            remote.profile.customTags?.length > 0
              ? remote.profile.customTags
              : [...DEFAULT_TAGS],
          seeded: false,
        },
        entries: remote.entries.filter((e) => !e.isSample),
        goals: remote.goals.filter((g) => !g.isSample),
        voiceNotes: remote.voiceNotes,
      });
    });

    return () => {
      unsubscribe();
    };
  }, [hydrated, user]);

  // Persist changes cleanly
  useEffect(() => {
    if (!hydrated) return;
    if (configured && !user) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    hasPendingDebounceRef.current = true;
    saveTimerRef.current = window.setTimeout(() => {
      hasPendingDebounceRef.current = false;
      void repoRef.current.saveState(state);
    }, 120);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [state, hydrated, configured, user]);

  // Auto-sync any voice notes recorded locally before cloud upload succeeded (converts to universal WAV/MP4)
  const syncingVoiceIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!hydrated || !user) return;
    const unsynced = state.voiceNotes.filter(
      (vn) => !vn.storagePath && !syncingVoiceIdsRef.current.has(vn.id)
    );
    if (unsynced.length === 0) return;

    unsynced.forEach((vn) => {
      syncingVoiceIdsRef.current.add(vn.id);
      void (async () => {
        try {
          const localBlob = await localRepository.getAudioBlob(vn.id);
          if (!localBlob) return;
          const prepared = await ensureUniversalAudioBlob(localBlob, vn.mimeType);
          const uploaded = await repoRef.current.saveAudioBlob(
            vn.id,
            prepared.blob,
            prepared.mimeType
          );
          if (uploaded.storagePath) {
            setState((prev) => ({
              ...prev,
              voiceNotes: prev.voiceNotes.map((item) =>
                item.id === vn.id
                  ? {
                      ...item,
                      mimeType: prepared.mimeType,
                      storagePath: uploaded.storagePath,
                      downloadUrl: uploaded.downloadUrl,
                    }
                  : item
              ),
            }));
          }
        } catch {
          syncingVoiceIdsRef.current.delete(vn.id);
        }
      })();
    });
  }, [hydrated, user, state.voiceNotes]);

  // Daily reminder & Birthday browser notification scheduler
  useEffect(() => {
    if (!hydrated || typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    const sendNotif = (title: string, body: string) => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.ready
          .then((reg) => reg.showNotification(title, { body, icon: "/icons/icon-192.png" }))
          .catch(() => new Notification(title, { body, icon: "/icons/icon-192.png" }));
      } else {
        new Notification(title, { body, icon: "/icons/icon-192.png" });
      }
    };

    // Birthday wish once per birthday
    const bday = getBirthdayInfo(state.profile.birthDate);
    if (bday.valid && bday.isToday) {
      const bdayFlag = `keep27_bday_notified_${todayKey}`;
      if (!window.localStorage.getItem(bdayFlag)) {
        window.localStorage.setItem(bdayFlag, "1");
        sendNotif(
          `Happy Birthday, ${state.profile.name || "friend"}!`,
          "Wishing you a calm, memorable year ahead. Keep a note from today."
        );
      }
    }

    if (!state.profile.reminderEnabled || !state.profile.reminderTime) return;

    const checkReminder = () => {
      const now = new Date();
      const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;
      const flagKey = `keep27_reminded_${todayKey}_${state.profile.reminderTime}`;
      if (
        currentHHMM === state.profile.reminderTime &&
        !window.localStorage.getItem(flagKey)
      ) {
        window.localStorage.setItem(flagKey, "1");
        sendNotif(
          "Time to keep today",
          "Take two quiet minutes to log a win or record a voice note."
        );
      }
    };

    checkReminder();
    const interval = window.setInterval(checkReminder, 30000);
    return () => window.clearInterval(interval);
  }, [
    hydrated,
    todayKey,
    state.profile.birthDate,
    state.profile.name,
    state.profile.reminderEnabled,
    state.profile.reminderTime,
  ]);

  const todayEntry = useMemo(
    () => state.entries.find((e) => e.dateKey === todayKey),
    [state.entries, todayKey]
  );

  const streak = useMemo(
    () => computeOverallStreak(state.entries, state.goals),
    [state.entries, state.goals]
  );

  const hasSampleData = useMemo(
    () => state.entries.some((e) => e.isSample) || state.goals.some((g) => g.isSample),
    [state.entries, state.goals]
  );

  const allTags = useMemo(() => {
    const set = new Set<string>([...DEFAULT_TAGS, ...state.profile.customTags]);
    for (const e of state.entries) {
      for (const t of e.tags) set.add(t);
    }
    for (const g of state.goals) {
      if (g.tag) set.add(g.tag);
    }
    return Array.from(set);
  }, [state.profile.customTags, state.entries, state.goals]);

  const addWin = useCallback(
    (text: string, dateKey: string = todayKey, tag?: string) => {
      const clean = text.trim();
      if (!clean) return;
      setState((prev) => {
        const [entry, entries] = ensureEntryForDate(prev.entries, dateKey);
        const newWin = {
          id: createId("win"),
          text: clean,
          createdAt: new Date().toISOString(),
          ...(tag ? { tag } : {}),
        };
        const updatedTags = tag && !entry.tags.includes(tag) ? [...entry.tags, tag] : entry.tags;
        const nextEntry: JournalEntry = {
          ...entry,
          wins: [newWin, ...entry.wins],
          tags: updatedTags,
          updatedAt: new Date().toISOString(),
          isSample: false,
        };
        return {
          ...prev,
          entries: entries.map((e) => (e.id === entry.id ? nextEntry : e)),
        };
      });
    },
    [todayKey]
  );

  const updateWin = useCallback((dateKey: string, winId: string, text: string, tag?: string) => {
    const clean = text.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((entry) => {
        if (entry.dateKey !== dateKey) return entry;
        return {
          ...entry,
          wins: entry.wins.map((w) =>
            w.id === winId
              ? { id: w.id, text: clean, createdAt: w.createdAt, ...(tag ? { tag } : {}) }
              : w
          ),
          updatedAt: new Date().toISOString(),
          isSample: false,
        };
      }),
    }));
  }, []);

  const deleteWin = useCallback((dateKey: string, winId: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((entry) => {
        if (entry.dateKey !== dateKey) return entry;
        return {
          ...entry,
          wins: entry.wins.filter((w) => w.id !== winId),
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  }, []);

  const saveJournalEntry = useCallback((input: SaveJournalInput): JournalEntry => {
    let savedEntry: JournalEntry | null = null;
    setState((prev) => {
      const [entry, entries] = ensureEntryForDate(prev.entries, input.dateKey);
      const nextEntry: JournalEntry = {
        ...entry,
        prompt: input.prompt.trim() || entry.prompt,
        reflection: input.reflection,
        tags: input.tags,
        wins: input.wins !== undefined ? input.wins : entry.wins,
        mood: input.mood !== undefined ? input.mood : entry.mood,
        energy: input.energy !== undefined ? input.energy : entry.energy,
        updatedAt: new Date().toISOString(),
        isSample: false,
      };
      savedEntry = nextEntry;
      return {
        ...prev,
        entries: entries
          .map((e) => (e.id === entry.id ? nextEntry : e))
          .sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
      };
    });
    return (
      savedEntry ?? {
        id: createId("entry"),
        dateKey: input.dateKey,
        prompt: input.prompt,
        reflection: input.reflection,
        wins: input.wins ?? [],
        tags: input.tags,
        mood: input.mood,
        energy: input.energy,
        voiceNoteIds: [],
        updatedAt: new Date().toISOString(),
      }
    );
  }, []);

  const deleteJournalEntry = useCallback(async (entryId: string) => {
    let voiceNotesToDelete: VoiceNote[] = [];
    setState((prev) => {
      const target = prev.entries.find((e) => e.id === entryId);
      const ids = target?.voiceNoteIds ?? [];
      voiceNotesToDelete = prev.voiceNotes.filter((vn) => ids.includes(vn.id));
      return {
        ...prev,
        entries: prev.entries.filter((e) => e.id !== entryId),
        voiceNotes: prev.voiceNotes.filter((vn) => !ids.includes(vn.id)),
      };
    });
    await Promise.all(
      voiceNotesToDelete.map((vn) => repoRef.current.deleteAudioBlob(vn.id, vn.storagePath))
    );
  }, []);

  const setTodayMood = useCallback(
    (mood: MoodLevel) => {
      setState((prev) => {
        const [entry, entries] = ensureEntryForDate(prev.entries, todayKey);
        const nextEntry: JournalEntry = {
          ...entry,
          mood,
          updatedAt: new Date().toISOString(),
          isSample: false,
        };
        return {
          ...prev,
          entries: entries.map((e) => (e.id === entry.id ? nextEntry : e)),
        };
      });
    },
    [todayKey]
  );

  const setTodayEnergy = useCallback(
    (energy: EnergyLevel) => {
      setState((prev) => {
        const [entry, entries] = ensureEntryForDate(prev.entries, todayKey);
        const nextEntry: JournalEntry = {
          ...entry,
          energy,
          updatedAt: new Date().toISOString(),
          isSample: false,
        };
        return {
          ...prev,
          entries: entries.map((e) => (e.id === entry.id ? nextEntry : e)),
        };
      });
    },
    [todayKey]
  );

  const addVoiceNote = useCallback(async (input: AddVoiceNoteInput): Promise<VoiceNote> => {
    const compactDate = input.dateKey.replace(/-/g, "");
    const suffix = createId("v").replace(/^v_/, "");
    const id = `voice_${compactDate}_${suffix}`;
    const uploaded = await repoRef.current.saveAudioBlob(id, input.blob, input.mimeType);

    const note: VoiceNote = {
      id,
      dateKey: input.dateKey,
      title: input.title.trim() || "Daily voice reflection",
      durationSec: Math.max(1, Math.round(input.durationSec)),
      mimeType: input.mimeType || "audio/webm",
      createdAt: new Date().toISOString(),
      transcript: input.transcript?.trim() || undefined,
      waveform: input.waveform.length > 0 ? input.waveform : [0.25, 0.4, 0.65, 0.45, 0.3],
      storagePath: uploaded.storagePath,
      downloadUrl: uploaded.downloadUrl,
    };

    setState((prev) => {
      const [entry, entries] = ensureEntryForDate(prev.entries, input.dateKey);
      const nextEntry: JournalEntry = {
        ...entry,
        voiceNoteIds: [id, ...entry.voiceNoteIds],
        updatedAt: new Date().toISOString(),
        isSample: false,
      };
      return {
        ...prev,
        entries: entries
          .map((e) => (e.id === entry.id ? nextEntry : e))
          .sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
        voiceNotes: [note, ...prev.voiceNotes],
      };
    });

    return note;
  }, []);

  const updateVoiceNoteTranscript = useCallback((voiceNoteId: string, transcript: string) => {
    const clean = transcript.trim();
    setState((prev) => ({
      ...prev,
      voiceNotes: prev.voiceNotes.map((v) =>
        v.id === voiceNoteId ? { ...v, transcript: clean || undefined } : v
      ),
    }));
  }, []);

  const deleteVoiceNote = useCallback(async (voiceNoteId: string) => {
    let storagePath: string | undefined;
    setState((prev) => {
      storagePath = prev.voiceNotes.find((v) => v.id === voiceNoteId)?.storagePath;
      return {
        ...prev,
        voiceNotes: prev.voiceNotes.filter((v) => v.id !== voiceNoteId),
        entries: prev.entries.map((entry) => ({
          ...entry,
          voiceNoteIds: entry.voiceNoteIds.filter((id) => id !== voiceNoteId),
        })),
      };
    });
    await repoRef.current.deleteAudioBlob(voiceNoteId, storagePath);
  }, []);

  const getVoiceNoteBlob = useCallback(
    async (voiceNoteId: string): Promise<Blob | null> => {
      const note = state.voiceNotes.find((v) => v.id === voiceNoteId);
      return repoRef.current.getAudioBlob(voiceNoteId, note);
    },
    [state.voiceNotes]
  );

  const addGoal = useCallback((input: NewGoalInput): Goal => {
    const resolvedType: GoalTrackingType =
      input.trackingType || (input.frequency === "daily" ? "habit" : "count");
    const resolvedTarget =
      resolvedType === "habit"
        ? 1
        : resolvedType === "percent"
        ? 100
        : Math.max(1, Math.min(1_000_000_000_000, input.targetCount));
    const goal: Goal = {
      id: createId("goal"),
      title: input.title.trim(),
      note: input.note?.trim() || undefined,
      category: input.category,
      frequency: input.frequency,
      trackingType: resolvedType,
      currency: resolvedType === "money" ? input.currency?.trim() || "$" : undefined,
      unit: resolvedType === "count" ? input.unit?.trim() || undefined : undefined,
      targetCount: resolvedTarget,
      currentCount: 0,
      completedDates: [],
      deadline: input.deadline || undefined,
      tag: input.tag || undefined,
      status: "active",
      createdAt: new Date().toISOString(),
      isSample: false,
    };
    setState((prev) => ({
      ...prev,
      goals: [goal, ...prev.goals],
    }));
    return goal;
  }, []);

  const updateGoal = useCallback((goalId: string, patch: Partial<Goal>) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === goalId ? { ...g, ...patch, isSample: false } : g)),
    }));
  }, []);

  const toggleDailyGoal = useCallback(
    (goalId: string, dateKey: string = todayKey): boolean => {
      let nowDone = false;
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          if (getEffectiveTrackingType(g) === "habit") {
            const exists = g.completedDates.includes(dateKey);
            nowDone = !exists;
            const completedDates = exists
              ? g.completedDates.filter((d) => d !== dateKey)
              : [...g.completedDates, dateKey];
            return {
              ...g,
              completedDates,
              currentCount: nowDone ? 1 : 0,
              isSample: false,
            };
          }
          const target = getEffectiveTrackingType(g) === "percent" ? 100 : g.targetCount;
          const step = getEffectiveTrackingType(g) === "percent" ? 10 : 1;
          const nextCount =
            g.currentCount >= target
              ? Math.max(0, g.currentCount - step)
              : Math.min(target, g.currentCount + step);
          nowDone = nextCount >= target;
          return {
            ...g,
            currentCount: nextCount,
            completedDates:
              nextCount > g.currentCount && !g.completedDates.includes(dateKey)
                ? [...g.completedDates, dateKey]
                : g.completedDates,
            status: nowDone ? "completed" : "active",
            completedAt: nowDone ? new Date().toISOString() : undefined,
            isSample: false,
          };
        }),
      }));
      return nowDone;
    },
    [todayKey]
  );

  const incrementGoal = useCallback(
    (goalId: string, delta: number = 1): boolean => {
      let reachedTarget = false;
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          const target = getEffectiveTrackingType(g) === "percent" ? 100 : g.targetCount;
          const rawNext = Number((g.currentCount + delta).toFixed(2));
          const next = Math.max(0, Math.min(target, rawNext));
          reachedTarget = next >= target && g.currentCount < target;
          const completedDates =
            delta > 0 && !g.completedDates.includes(todayKey)
              ? [...g.completedDates, todayKey]
              : g.completedDates;
          return {
            ...g,
            currentCount: next,
            completedDates,
            status: next >= target ? "completed" : "active",
            completedAt: next >= target ? new Date().toISOString() : undefined,
            isSample: false,
          };
        }),
      }));
      return reachedTarget;
    },
    [todayKey]
  );

  const setGoalProgress = useCallback(
    (goalId: string, nextValue: number): boolean => {
      let reachedTarget = false;
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          const target = getEffectiveTrackingType(g) === "percent" ? 100 : g.targetCount;
          const next = Math.max(0, Math.min(target, Number(nextValue.toFixed(2))));
          reachedTarget = next >= target && g.currentCount < target;
          const completedDates =
            next > g.currentCount && !g.completedDates.includes(todayKey)
              ? [...g.completedDates, todayKey]
              : g.completedDates;
          return {
            ...g,
            currentCount: next,
            completedDates,
            status: next >= target ? "completed" : "active",
            completedAt: next >= target ? new Date().toISOString() : undefined,
            isSample: false,
          };
        }),
      }));
      return reachedTarget;
    },
    [todayKey]
  );

  const setGoalStatus = useCallback((goalId: string, status: GoalStatus) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        return {
          ...g,
          status,
          currentCount: status === "completed" ? g.targetCount : g.currentCount,
          completedAt: status === "completed" ? new Date().toISOString() : g.completedAt,
          isSample: false,
        };
      }),
    }));
  }, []);

  const deleteGoal = useCallback((goalId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...patch,
      },
    }));
  }, []);

  const addCustomTag = useCallback((tag: string) => {
    const clean = tag.trim();
    if (!clean) return;
    setState((prev) => {
      if (prev.profile.customTags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        profile: {
          ...prev.profile,
          customTags: [...prev.profile.customTags, clean],
        },
      };
    });
  }, []);

  const clearSampleData = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => !e.isSample),
      goals: prev.goals.filter((g) => !g.isSample),
      profile: {
        ...prev.profile,
        seeded: false,
      },
    }));
  }, []);

  const restoreSampleData = useCallback(() => {
    const sample = createSampleState();
    setState((prev) => {
      const existingEntryDates = new Set(prev.entries.map((e) => e.dateKey));
      const existingGoalIds = new Set(prev.goals.map((g) => g.id));
      return {
        ...prev,
        entries: [
          ...prev.entries,
          ...sample.entries.filter((e) => !existingEntryDates.has(e.dateKey)),
        ].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
        goals: [
          ...prev.goals,
          ...sample.goals.filter((g) => !existingGoalIds.has(g.id)),
        ],
        profile: {
          ...prev.profile,
          seeded: true,
        },
      };
    });
  }, []);

  const exportDataJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: "keep27",
        version: 2,
        ...state,
      },
      null,
      2
    );
  }, [state]);

  const value = useMemo<Keep27ContextValue>(
    () => ({
      state,
      hydrated,
      syncMode,
      todayKey,
      todayEntry,
      streak,
      hasSampleData,
      allTags,
      addWin,
      updateWin,
      deleteWin,
      saveJournalEntry,
      deleteJournalEntry,
      setTodayMood,
      setTodayEnergy,
      addVoiceNote,
      updateVoiceNoteTranscript,
      deleteVoiceNote,
      getVoiceNoteBlob,
      addGoal,
      updateGoal,
      toggleDailyGoal,
      incrementGoal,
      setGoalProgress,
      setGoalStatus,
      deleteGoal,
      updateProfile,
      addCustomTag,
      clearSampleData,
      restoreSampleData,
      exportDataJson,
    }),
    [
      state,
      hydrated,
      syncMode,
      todayKey,
      todayEntry,
      streak,
      hasSampleData,
      allTags,
      addWin,
      updateWin,
      deleteWin,
      saveJournalEntry,
      deleteJournalEntry,
      setTodayMood,
      setTodayEnergy,
      addVoiceNote,
      updateVoiceNoteTranscript,
      deleteVoiceNote,
      getVoiceNoteBlob,
      addGoal,
      updateGoal,
      toggleDailyGoal,
      incrementGoal,
      setGoalProgress,
      setGoalStatus,
      deleteGoal,
      updateProfile,
      addCustomTag,
      clearSampleData,
      restoreSampleData,
      exportDataJson,
    ]
  );

  return <Keep27Context.Provider value={value}>{children}</Keep27Context.Provider>;
}

export function useKeep27Store(): Keep27ContextValue {
  const ctx = useContext(Keep27Context);
  if (!ctx) {
    throw new Error("useKeep27Store must be used within Keep27Provider");
  }
  return ctx;
}
