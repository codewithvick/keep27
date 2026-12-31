"use client";

import React from "react";
import { motion } from "motion/react";

interface ProgressRingProps {
  ratio: number; // 0 to 1
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export function ProgressRing({
  ratio,
  size = 40,
  strokeWidth = 2.25,
  label,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EDEDEE"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#111111"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
        />
      </svg>
      {label !== undefined && (
        <span className="absolute text-[10px] font-medium tabular-nums text-[#111111]">
          {label}
        </span>
      )}
    </div>
  );
}
