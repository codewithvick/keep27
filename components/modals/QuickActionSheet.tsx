"use client";

import React from "react";
import { motion } from "motion/react";
import { BookOpen, Mic, Sparkles, Target } from "lucide-react";
import { BottomSheet } from "./BottomSheet";

interface QuickActionSheetProps {
  open: boolean;
  onClose: () => void;
  onSelectWin: () => void;
  onSelectVoice: () => void;
  onSelectJournal: () => void;
  onSelectGoal: () => void;
}

export function QuickActionSheet({
  open,
  onClose,
  onSelectWin,
  onSelectVoice,
  onSelectJournal,
  onSelectGoal,
}: QuickActionSheetProps) {
  const actions = [
    {
      title: "Log a win",
      desc: "Capture something you achieved today",
      icon: Sparkles,
      onClick: () => {
        onClose();
        onSelectWin();
      },
    },
    {
      title: "Record voice journal",
      desc: "Speak about what you did today—saved offline",
      icon: Mic,
      onClick: () => {
        onClose();
        onSelectVoice();
      },
    },
    {
      title: "Write daily reflection",
      desc: "Add notes, tags, and reflections for today",
      icon: BookOpen,
      onClick: () => {
        onClose();
        onSelectJournal();
      },
    },
    {
      title: "Set a new goal",
      desc: "Daily habit, weekly target, or milestone",
      icon: Target,
      onClick: () => {
        onClose();
        onSelectGoal();
      },
    },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Quick capture"
      subtitle="Keep a moment, a win, or a promise."
    >
      <div className="space-y-2">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.title}
              type="button"
              whileTap={{ scale: 0.985 }}
              transition={{ type: "spring", stiffness: 500, damping: 32 }}
              onClick={item.onClick}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-neutral-200/70 bg-white px-4 py-3.5 text-left transition-colors hover:border-neutral-300 hover:bg-neutral-50/80"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200/70 bg-[#FAFAFA] text-[#111111]">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium tracking-[-0.01em] text-[#111111]">
                  {item.title}
                </p>
                <p className="text-[12.5px] text-neutral-500">{item.desc}</p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </BottomSheet>
  );
}
