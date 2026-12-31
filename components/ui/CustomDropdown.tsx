"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

interface CustomDropdownProps<T extends string = string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  label?: string;
  placeholder?: string;
  variant?: "field" | "pill";
  align?: "left" | "right";
  className?: string;
}

/**
 * Custom hairline animated dropdown replacing native <select>.
 * Fully keyboard accessible (ArrowUp, ArrowDown, Enter, Escape).
 */
export function CustomDropdown<T extends string = string>({
  value,
  options,
  onChange,
  label,
  placeholder = "Select...",
  variant = "field",
  align = "left",
  className,
}: CustomDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    Math.max(0, options.findIndex((o) => o.value === value))
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        setActiveIndex(Math.max(0, options.findIndex((o) => o.value === value)));
        setOpen(true);
      } else if (options[activeIndex]) {
        onChange(options[activeIndex].value);
        setOpen(false);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((prev) => (prev + 1) % options.length);
      }
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
      }
    }
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      {label && (
        <span className="mb-1.5 block text-[12px] font-medium text-neutral-500">
          {label}
        </span>
      )}
      <motion.button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          setActiveIndex(Math.max(0, options.findIndex((o) => o.value === value)));
          setOpen((o) => !o);
        }}
        onKeyDown={handleKeyDown}
        whileTap={{ scale: 0.985 }}
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className={cn(
          "inline-flex items-center justify-between gap-2 border border-neutral-200/70 bg-white text-[#111111] transition-colors hover:border-neutral-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15",
          variant === "pill"
            ? "h-8 rounded-full px-3 text-[12.5px] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            : "h-10 w-full rounded-xl px-3.5 text-[13.5px] font-medium"
        )}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.18 }}
          className="shrink-0 text-neutral-400"
        >
          <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.6} />
        </motion.span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listId}
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
            className={cn(
              "absolute z-40 mt-1.5 min-w-[170px] max-h-60 overflow-y-auto rounded-2xl border border-neutral-200/80 bg-white p-1.5 shadow-[0_12px_32px_rgba(17,17,17,0.09)]",
              variant === "field" ? "inset-x-0" : align === "right" ? "right-0" : "left-0"
            )}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <li key={opt.value} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors",
                      isSelected
                        ? "bg-neutral-100 font-medium text-[#111111]"
                        : isActive
                        ? "bg-neutral-50 text-[#111111]"
                        : "text-neutral-600"
                    )}
                  >
                    <div className="min-w-0">
                      <span className="block truncate">{opt.label}</span>
                      {opt.description && (
                        <span className="block truncate text-[11px] text-neutral-400">
                          {opt.description}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#111111]" strokeWidth={1.75} />
                    )}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
