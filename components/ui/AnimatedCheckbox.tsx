"use client";

import React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

interface AnimatedCheckboxProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  subtitle?: string;
  meta?: string;
  className?: string;
}

/**
 * Tactile checkbox with 2-keyframe spring transition (Motion v12 safe),
 * SVG path-drawn checkmark, and smooth line-through animation.
 */
export function AnimatedCheckbox({
  checked,
  onChange,
  label,
  subtitle,
  meta,
  className,
}: AnimatedCheckboxProps) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onChange}
      whileTap={{ scale: 0.985 }}
      transition={{ type: "spring", stiffness: 520, damping: 34 }}
      className={cn(
        "group flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-neutral-50/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15",
        className
      )}
    >
      <motion.span
        initial={false}
        animate={{
          scale: checked ? 1 : 0.94,
          backgroundColor: checked ? "#111111" : "#FFFFFF",
          borderColor: checked ? "#111111" : "rgba(163,163,163,0.65)",
        }}
        transition={{ type: "spring", stiffness: 500, damping: 28 }}
        className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px] border"
      >
        <svg viewBox="0 0 14 14" className="h-3 w-3" fill="none" aria-hidden="true">
          <motion.path
            d="M2.8 7.3L5.6 10.1L11.2 4.2"
            stroke="#FAFAFA"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{
              pathLength: checked ? 1 : 0,
              opacity: checked ? 1 : 0,
            }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
      </motion.span>

      <div className="min-w-0 flex-1">
        <span className="relative inline-block max-w-full truncate text-[14px] font-medium tracking-[-0.01em] text-[#111111]">
          <span className={cn("transition-colors duration-200", checked && "text-neutral-400")}>
            {label}
          </span>
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{ scaleX: checked ? 1 : 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ originX: 0 }}
            className="pointer-events-none absolute inset-x-0 top-1/2 h-[1.25px] bg-neutral-400"
          />
        </span>
        {subtitle && (
          <p className="truncate text-[12px] text-neutral-500">{subtitle}</p>
        )}
      </div>

      {meta && (
        <span className="shrink-0 whitespace-nowrap rounded-full border border-neutral-200/70 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-neutral-500">
          {meta}
        </span>
      )}
    </motion.button>
  );
}
