"use client";

import React from "react";
import { motion } from "motion/react";
import { Battery, BatteryLow, BatteryMedium, Cloud, Compass, Flame, Moon, Sparkles } from "lucide-react";
import type { EnergyLevel, MoodLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

const MOODS: Array<{ id: MoodLevel; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> = [
  { id: "calm", label: "Calm", icon: Cloud },
  { id: "focused", label: "Focused", icon: Compass },
  { id: "energized", label: "Bright", icon: Flame },
  { id: "reflective", label: "Quiet", icon: Sparkles },
  { id: "tired", label: "Low", icon: Moon },
];

const ENERGIES: Array<{ id: EnergyLevel; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> = [
  { id: 1, label: "Low", icon: BatteryLow },
  { id: 2, label: "Steady", icon: BatteryMedium },
  { id: 3, label: "High", icon: Battery },
];

interface MoodSelectorProps {
  mood?: MoodLevel;
  energy?: EnergyLevel;
  onMoodChange: (mood: MoodLevel) => void;
  onEnergyChange: (energy: EnergyLevel) => void;
}

export function MoodSelector({
  mood,
  energy,
  onMoodChange,
  onEnergyChange,
}: MoodSelectorProps) {
  return (
    <div className="space-y-3">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400">
            Tone of day
          </span>
          {mood && (
            <span className="text-[11.5px] font-medium capitalize text-neutral-500">
              {MOODS.find((m) => m.id === mood)?.label}
            </span>
          )}
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {MOODS.map((item) => {
            const Icon = item.icon;
            const selected = mood === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onMoodChange(item.id)}
                style={
                  selected
                    ? {
                        backgroundColor: "#111111",
                        borderColor: "#111111",
                        color: "#FAFAFA",
                      }
                    : undefined
                }
                className={cn(
                  "relative flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-[11px] font-medium transition-colors",
                  selected
                    ? "border-neutral-950 bg-neutral-950 text-white shadow-[0_2px_8px_rgba(17,17,17,0.16)]"
                    : "border-neutral-200/70 bg-white text-neutral-500 hover:border-neutral-300 hover:text-[#111111]"
                )}
              >
                <Icon className="relative z-10 h-4 w-4" strokeWidth={1.6} />
                <span className="relative z-10">{item.label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-neutral-200/70 pt-3">
        <span className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-neutral-400">
          Energy
        </span>
        <div className="inline-flex rounded-full border border-neutral-200/70 bg-neutral-50 p-0.5">
          {ENERGIES.map((item) => {
            const Icon = item.icon;
            const selected = energy === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onEnergyChange(item.id)}
                style={
                  selected
                    ? {
                        backgroundColor: "#FFFFFF",
                        color: "#111111",
                      }
                    : undefined
                }
                className={cn(
                  "relative inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                  selected
                    ? "border border-neutral-200/80 bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                    : "border border-transparent text-neutral-500 hover:text-neutral-800"
                )}
              >
                <Icon className="relative z-10 h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="relative z-10">{item.label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
