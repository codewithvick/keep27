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
          "relative flex h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-full px-2 text-[10.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15",
          isActive ? "text-neutral-950" : "text-neutral-400 hover:text-neutral-700"
        )}
      >
        {isActive && (
          <motion.span
            layoutId="bottom-nav-active-pill"
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
            style={{ backgroundColor: "#ECECEE" }}
            className="absolute inset-0 rounded-full"
          />
        )}
        <Icon className="relative z-10 h-[18px] w-[18px]" strokeWidth={isActive ? 1.9 : 1.5} />
        <span className="relative z-10 leading-none">{tab.label}</span>
      </button>
    );
  };

  return (
    <div
      style={{
        background:
          "linear-gradient(to top, #FAFAFA 42%, rgba(250, 250, 250, 0.88) 72%, rgba(250, 250, 250, 0) 100%)",
      }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md px-4 pt-6 pb-[max(0.9rem,env(safe-area-inset-bottom))]"
    >
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white p-1.5 shadow-[0_10px_30px_-8px_rgba(17,17,17,0.14),0_2px_6px_rgba(17,17,17,0.04)]"
      >
        {LEFT_TABS.map(renderTab)}

        <motion.button
          type="button"
          onClick={onQuickAction}
          aria-label="Quick capture"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: "spring", stiffness: 520, damping: 28 }}
          style={{
            width: 48,
            height: 48,
            backgroundColor: "#111111",
            color: "#FAFAFA",
          }}
          className="mx-0.5 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-950 text-white shadow-[0_4px_14px_rgba(17,17,17,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/30"
        >
          <Plus className="h-5 w-5" strokeWidth={1.9} />
        </motion.button>

        {RIGHT_TABS.map(renderTab)}
      </nav>
    </div>
  );
}
