"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { SpringButton } from "./SpringButton";
import { cn } from "@/lib/utils";

export interface CornerFanItem {
  id: string;
  label: string;
  theme: "dark" | "light" | "stone" | "ivory";
  content: React.ReactNode;
}

interface CornerFanDeckProps {
  items: CornerFanItem[];
  className?: string;
}

/**
 * amicro.dev-inspired Corner Fan deck:
 * Fans collectible cards radially from a fixed bottom-left origin.
 * Tap/click any card to fan out or bring a specific card cleanly to the front.
 */
export function CornerFanDeck({ items, className }: CornerFanDeckProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [fanned, setFanned] = useState(true);

  if (items.length === 0) return null;

  const total = items.length;

  const orderedIndices = items.map((_, i) => (activeIndex + i) % total);

  const goNext = () => setActiveIndex((prev) => (prev + 1) % total);
  const goPrev = () => setActiveIndex((prev) => (prev - 1 + total) % total);

  const themeClass = (theme: CornerFanItem["theme"]) => {
    switch (theme) {
      case "dark":
        return "k27-dot-grid-dark border-neutral-800 bg-[#111111] text-[#FAFAFA] shadow-[0_18px_38px_-14px_rgba(17,17,17,0.45)]";
      case "stone":
        return "border-neutral-200/90 bg-[#F4F4F5] text-[#111111] shadow-[0_12px_28px_-12px_rgba(17,17,17,0.14)]";
      case "ivory":
        return "border-stone-200/90 bg-[#F8F6F1] text-[#111111] shadow-[0_12px_28px_-12px_rgba(17,17,17,0.14)]";
      default:
        return "border-neutral-200/90 bg-[#FFFFFF] text-[#111111] shadow-[0_14px_30px_-12px_rgba(17,17,17,0.16)]";
    }
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Radial Corner Fan Stage — anchored to bottom-left origin */}
      <div
        className="relative mx-auto h-[325px] w-full max-w-[330px] pt-3 pr-10 pb-2 pl-1 select-none"
        aria-label="Corner Fan recap cards"
      >
        {[...orderedIndices].reverse().map((itemIdx) => {
          const item = items[itemIdx];
          // Position in stack: 0 = front active card, 1..n = fanned behind to the right
          const stackPos = (itemIdx - activeIndex + total) % total;
          const isFront = stackPos === 0;

          const rotateDeg = fanned ? stackPos * 6.5 : stackPos * 1.8;
          const translateX = fanned ? stackPos * 14 : stackPos * 4;
          const translateY = fanned ? -stackPos * 5 : -stackPos * 3;
          const scale = 1 - stackPos * 0.035;
          const zIndex = total - stackPos;

          return (
            <motion.div
              key={item.id}
              role="button"
              tabIndex={0}
              aria-label={`View ${item.label} card`}
              onClick={() => {
                if (isFront) {
                  setFanned((f) => !f);
                } else {
                  setActiveIndex(itemIdx);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (isFront) setFanned((f) => !f);
                  else setActiveIndex(itemIdx);
                }
              }}
              initial={false}
              animate={{
                rotate: rotateDeg,
                x: translateX,
                y: translateY,
                scale,
                opacity: 1 - stackPos * 0.07,
              }}
              whileHover={isFront ? { y: -4 } : { rotate: rotateDeg + 2.5 }}
              transition={{
                type: "spring",
                stiffness: 320,
                damping: 26,
                mass: 0.85,
              }}
              style={{
                zIndex,
                transformOrigin: "bottom left",
              }}
              className={cn(
                "absolute inset-x-1 top-3 bottom-2 flex cursor-pointer flex-col justify-between overflow-hidden rounded-[26px] border p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25",
                themeClass(item.theme)
              )}
            >
              <div className="flex-1">{item.content}</div>
              <div className="mt-3 flex items-center justify-between pt-2 text-[11px]">
                <span
                  className={cn(
                    "font-medium",
                    item.theme === "dark" ? "text-neutral-400" : "text-neutral-400"
                  )}
                >
                  {item.label}
                </span>
                <span
                  className={cn(
                    "tabular-nums",
                    item.theme === "dark" ? "text-neutral-500" : "text-neutral-400"
                  )}
                >
                  {itemIdx + 1} / {total}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Crisp Deck Controls */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          <SpringButton
            variant="secondary"
            size="icon"
            onClick={goPrev}
            aria-label="Previous recap card"
            className="h-8.5 w-8.5 rounded-full"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.7} />
          </SpringButton>
          <SpringButton
            variant="secondary"
            size="icon"
            onClick={goNext}
            aria-label="Next recap card"
            className="h-8.5 w-8.5 rounded-full"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.7} />
          </SpringButton>
        </div>

        {/* Dot / label pills */}
        <div className="flex items-center gap-1.5">
          {items.map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Jump to ${item.label}`}
                className={cn(
                  "h-1.5 cursor-pointer rounded-full transition-all duration-200",
                  active ? "w-5 bg-[#111111]" : "w-1.5 bg-neutral-300 hover:bg-neutral-400"
                )}
              />
            );
          })}
        </div>

        <SpringButton
          variant="secondary"
          size="xs"
          onClick={() => setFanned((f) => !f)}
        >
          <Layers className="h-3.5 w-3.5" strokeWidth={1.6} />
          {fanned ? "Stack" : "Fan"}
        </SpringButton>
      </div>
    </div>
  );
}
