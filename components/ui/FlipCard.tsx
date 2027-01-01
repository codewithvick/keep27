"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface FlipCardProps {
  front: React.ReactNode;
  back: React.ReactNode;
  className?: string;
  minHeight?: string;
  flipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
  frontHint?: string;
  backHint?: string;
  darkBack?: boolean;
  ariaLabel?: string;
}

/**
 * Interactive 3D spring flip card with strict backface isolation
 * so the hidden face never bleeds through or captures clicks.
 */
export function FlipCard({
  front,
  back,
  className,
  minHeight = "min-h-[210px]",
  flipped: controlledFlipped,
  onFlipChange,
  frontHint = "Flip",
  backHint = "Front",
  darkBack = true,
  ariaLabel = "Interactive flip card",
}: FlipCardProps) {
  const [internalFlipped, setInternalFlipped] = useState(false);
  const isFlipped = controlledFlipped !== undefined ? controlledFlipped : internalFlipped;

  const toggleFlip = () => {
    const next = !isFlipped;
    if (controlledFlipped === undefined) {
      setInternalFlipped(next);
    }
    onFlipChange?.(next);
  };

  return (
    <div className={cn("k27-perspective w-full", className)}>
      <motion.div
        role="button"
        tabIndex={0}
        aria-pressed={isFlipped}
        aria-label={ariaLabel}
        onClick={toggleFlip}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleFlip();
          }
        }}
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.99 }}
        transition={{
          rotateY: { type: "spring", stiffness: 260, damping: 26, mass: 0.9 },
          y: { type: "spring", stiffness: 420, damping: 28 },
          scale: { type: "spring", stiffness: 500, damping: 32 },
        }}
        style={{ transformStyle: "preserve-3d" }}
        className={cn(
          "relative w-full cursor-pointer select-none rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25 focus-visible:ring-offset-2",
          minHeight
        )}
      >
        {/* Front Face */}
        <div
          style={{
            transform: "rotateY(0deg) translateZ(1px)",
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
          }}
          className={cn(
            "k27-card relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[24px] p-5",
            minHeight,
            isFlipped ? "pointer-events-none" : "pointer-events-auto"
          )}
        >
          <div className="relative z-10 flex-1">{front}</div>
          <div className="relative z-10 mt-3 flex items-center justify-end">
            <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200/80 bg-[#FAFAFA] px-2.5 py-1 text-[10.5px] font-medium text-neutral-500">
              <RotateCw className="h-2.5 w-2.5" strokeWidth={1.7} />
              {frontHint}
            </span>
          </div>
        </div>

        {/* Back Face */}
        <div
          style={{
            transform: "rotateY(180deg) translateZ(1px)",
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
          }}
          className={cn(
            "absolute inset-0 flex h-full w-full flex-col justify-between overflow-hidden rounded-[24px] p-5",
            isFlipped ? "pointer-events-auto" : "pointer-events-none",
            darkBack
              ? "k27-dot-grid-dark border border-neutral-800 bg-[#111111] text-[#FAFAFA] shadow-[0_14px_34px_-12px_rgba(17,17,17,0.4)]"
              : "k27-card k27-dot-grid text-[#111111]"
          )}
        >
          <div className="relative z-10 flex-1">{back}</div>
          <div className="relative z-10 mt-3 flex items-center justify-end">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-medium",
                darkBack
                  ? "border-white/15 bg-white/10 text-neutral-300"
                  : "border-neutral-200/80 bg-white text-neutral-500"
              )}
            >
              <RotateCw className="h-2.5 w-2.5" strokeWidth={1.7} />
              {backHint}
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
