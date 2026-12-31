import type { Keep27State } from "./types";
import { DEFAULT_TAGS, getOffsetDateKey, getPromptForDate } from "./utils";

function makeIso(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createSampleState(): Keep27State {
  const today = getOffsetDateKey(0);
  const yesterday = getOffsetDateKey(1);
  const twoDaysAgo = getOffsetDateKey(2);

  return {
    profile: {
      name: "Alex",
      avatarSeed: "Soren",
      customTags: [...DEFAULT_TAGS],
      installBannerDismissed: false,
      seeded: true,
    },
    entries: [
      {
        id: "entry_sample_0",
        dateKey: today,
        prompt: getPromptForDate(today),
        reflection:
          "Started the morning without checking notifications for the first hour. Deep work felt noticeably calmer.\n\n- Finished the architecture outline before lunch\n- Kept afternoon meetings crisp and under 25 minutes\n\n> Consistency is quieter than intensity, and lasts much longer.",
        wins: [
          {
            id: "win_sample_1",
            text: "Shipped the clean mobile navigation layout before noon",
            createdAt: makeIso(0, 11, 20),
            tag: "Work",
          },
          {
            id: "win_sample_2",
            text: "Walked 25 minutes outside after lunch with no headphones",
            createdAt: makeIso(0, 13, 45),
            tag: "Health",
          },
        ],
        tags: ["Work", "Health"],
        mood: "focused",
        energy: 3,
        voiceNoteIds: [],
        updatedAt: makeIso(0, 14, 10),
        isSample: true,
      },
      {
        id: "entry_sample_1",
        dateKey: yesterday,
        prompt: getPromptForDate(yesterday),
        reflection:
          "Spent 40 minutes reading chapters on **calm software design** and took margin notes instead of rushing.\n\n- Refined weekly priorities down to three clear outcomes\n- Cooked a simple dinner at home instead of ordering in",
        wins: [
          {
            id: "win_sample_3",
            text: "Completed two uninterrupted reading sessions",
            createdAt: makeIso(1, 9, 15),
            tag: "Learning",
          },
          {
            id: "win_sample_4",
            text: "Cleared inbox to zero and archived old project threads",
            createdAt: makeIso(1, 16, 30),
            tag: "Work",
          },
          {
            id: "win_sample_5",
            text: "Stretched for 15 minutes before bed",
            createdAt: makeIso(1, 21, 50),
            tag: "Health",
          },
        ],
        tags: ["Learning", "Work", "Health"],
        mood: "calm",
        energy: 2,
        voiceNoteIds: [],
        updatedAt: makeIso(1, 22, 5),
        isSample: true,
      },
      {
        id: "entry_sample_2",
        dateKey: twoDaysAgo,
        prompt: getPromptForDate(twoDaysAgo),
        reflection:
          "Slow start, steady finish. Reminded myself that showing up for *ten focused minutes* beats waiting for a free afternoon.\n\n- Sketched the personal roadmap for Q1\n- Caught up with a friend over coffee",
        wins: [
          {
            id: "win_sample_6",
            text: "Wrote first draft of personal quarterly goals",
            createdAt: makeIso(2, 10, 40),
            tag: "Personal",
          },
          {
            id: "win_sample_7",
            text: "Logged a 5k evening run despite cold weather",
            createdAt: makeIso(2, 18, 25),
            tag: "Health",
          },
        ],
        tags: ["Personal", "Health"],
        mood: "reflective",
        energy: 2,
        voiceNoteIds: [],
        updatedAt: makeIso(2, 20, 15),
        isSample: true,
      },
    ],
    goals: [
      {
        id: "goal_sample_1",
        title: "Write 3 lines of daily reflection",
        note: "Evening check-in or quick voice memo",
        category: "daily",
        frequency: "daily",
        targetCount: 1,
        currentCount: 1,
        completedDates: [twoDaysAgo, yesterday, today],
        tag: "Personal",
        status: "active",
        createdAt: makeIso(5, 8, 0),
        isSample: true,
      },
      {
        id: "goal_sample_2",
        title: "20 minutes of daylight movement",
        note: "Walk, stretch, or run without screens",
        category: "daily",
        frequency: "daily",
        targetCount: 1,
        currentCount: 0,
        completedDates: [twoDaysAgo, yesterday],
        tag: "Health",
        status: "active",
        createdAt: makeIso(5, 8, 5),
        isSample: true,
      },
      {
        id: "goal_sample_3",
        title: "Deep focus sessions (45m)",
        note: "Four distraction-free blocks each week",
        category: "weekly",
        frequency: "weekly",
        targetCount: 4,
        currentCount: 3,
        completedDates: [yesterday, today],
        tag: "Work",
        status: "active",
        createdAt: makeIso(6, 9, 0),
        isSample: true,
      },
      {
        id: "goal_sample_4",
        title: "Read 12 non-fiction books this year",
        note: "Keep short takeaways in Journal",
        category: "milestone",
        frequency: "once",
        targetCount: 12,
        currentCount: 4,
        completedDates: [],
        deadline: `${new Date().getFullYear()}-12-31`,
        tag: "Learning",
        status: "active",
        createdAt: makeIso(14, 10, 0),
        isSample: true,
      },
    ],
    voiceNotes: [],
  };
}
