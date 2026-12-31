"use client";

import React from "react";
import { motion } from "motion/react";
import { BookOpen, Home, Layers, Plus, Target } from "lucide-react";
import type { AppTab } from "@/lib/types";
import { cn } from "@/lib/utils";

interface BottomNavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onQuickAction: () => void;
}

const LEFT_TABS: Array<{
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: "today", label: "Home", icon: Home },
  { id: "goals", label: "Goals", icon: Target },
];

const RIGHT_TABS: Array<{
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: "journal", label: "Journal", icon: BookOpen },
  { id: "recap", label: "Recap", icon: Layers },
];

export function BottomNav({ activeTab, onTabChange, onQuickAction }: BottomNavProps) {
  const renderTab = (tab: {
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }) => {
    const Icon = tab.icon;
    const isActive = activeTab === tab.id;
    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => onTabChange(tab.id)}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "relative flex h-11 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-[10.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15",
          isActive ? "text-[#111111]" : "text-neutral-400 hover:text-neutral-700"
        )}
      >
        {isActive && (
          <motion.span
            layoutId="bottom-nav-active-pill"
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
            className="absolute inset-x-1 inset-y-1 rounded-full border border-neutral-200/70 bg-neutral-100/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
          />
        )}
        <Icon className="relative z-10 h-[18px] w-[18px]" strokeWidth={isActive ? 1.85 : 1.5} />
        <span className="relative z-10 leading-none">{tab.label}</span>
      </button>
    );
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto flex items-center gap-1 rounded-full border border-neutral-200/90 bg-white/92 p-1.5 shadow-[0_12px_36px_-8px_rgba(17,17,17,0.14),0_2px_6px_rgba(17,17,17,0.04)] backdrop-blur-md"
      >
        {LEFT_TABS.map(renderTab)}

        <motion.button
          type="button"
          onClick={onQuickAction}
          aria-label="Quick capture"
          whileHover={{ scale: 1.05, y: -1 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 520, damping: 28 }}
          className="mx-1 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#0D0D0D] bg-gradient-to-b from-[#262626] to-[#111111] text-[#FAFAFA] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_6px_16px_-4px_rgba(17,17,17,0.38)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/30"
        >
          <Plus className="h-5 w-5" strokeWidth={1.8} />
        </motion.button>

        {RIGHT_TABS.map(renderTab)}
      </nav>
    </div>
  );
}
