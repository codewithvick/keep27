export type MoodLevel = "calm" | "focused" | "energized" | "reflective" | "tired";

export type EnergyLevel = 1 | 2 | 3;

export type GoalCategory = "daily" | "weekly" | "milestone";

export type GoalFrequency = "daily" | "weekly" | "once";

export type GoalStatus = "active" | "completed" | "archived";

export type GoalTrackingType = "habit" | "money" | "count" | "percent";

export type AppTab = "today" | "goals" | "journal" | "recap" | "settings";

export interface WinItem {
  id: string;
  text: string;
  createdAt: string;
  tag?: string;
}

export interface VoiceNote {
  id: string;
  dateKey: string;
  title: string;
  durationSec: number;
  mimeType: string;
  createdAt: string;
  transcript?: string;
  waveform: number[];
  storagePath?: string;
  downloadUrl?: string;
}

export interface JournalEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD
  prompt: string;
  reflection: string;
  wins: WinItem[];
  tags: string[];
  mood?: MoodLevel;
  energy?: EnergyLevel;
  voiceNoteIds: string[];
  updatedAt: string;
  isSample?: boolean;
}

export interface Goal {
  id: string;
  title: string;
  note?: string;
  category: GoalCategory;
  frequency: GoalFrequency;
  trackingType?: GoalTrackingType;
  currency?: string;
  unit?: string;
  targetCount: number;
  currentCount: number;
  completedDates: string[];
  deadline?: string;
  tag?: string;
  status: GoalStatus;
  createdAt: string;
  completedAt?: string;
  isSample?: boolean;
}

export type PlanTier = "free" | "pro";

export type BillingCycle = "monthly" | "yearly";

export interface UserProfile {
  name: string;
  avatarSeed: string;
  birthDate?: string; // YYYY-MM-DD
  reminderEnabled?: boolean;
  reminderTime?: string; // HH:MM
  onboardingCompleted?: boolean;
  plan?: PlanTier;
  proRequestedAt?: string;
  proBillingCycle?: BillingCycle;
  customTags: string[];
  installBannerDismissed: boolean;
  seeded: boolean;
}

export interface Keep27State {
  profile: UserProfile;
  entries: JournalEntry[];
  goals: Goal[];
  voiceNotes: VoiceNote[];
}

export interface Keep27Repository {
  loadState(): Promise<Keep27State | null>;
  saveState(state: Keep27State): Promise<void>;
  subscribeState?: (onChange: (state: Keep27State) => void) => () => void;
  saveAudioBlob(id: string, blob: Blob, mimeType?: string): Promise<{ storagePath?: string; downloadUrl?: string }>;
  getAudioBlob(id: string, note?: VoiceNote): Promise<Blob | null>;
  deleteAudioBlob(id: string, storagePath?: string): Promise<void>;
  clearAllAudioBlobs(): Promise<void>;
}
