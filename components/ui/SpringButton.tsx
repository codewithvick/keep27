"use client";

import React from "react";
import { AnimatePresence, motion, type HTMLMotionProps } from "motion/react";
import { cn } from "@/lib/utils";

interface SpringButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "soft";
  size?: "xs" | "sm" | "md" | "lg" | "icon";
  statusKey?: string;
  children: React.ReactNode;
}

/**
 * Crisp editorial tactile button with zero wrapping glitches,
 * subtle depth, and 2-keyframe spring press physics.
 */
export function SpringButton({
  variant = "primary",
  size = "md",
  statusKey,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: SpringButtonProps) {
  const variantClasses = {
    primary:
      "bg-[#111111] text-[#FAFAFA] border border-[#111111] shadow-[0_1px_2px_rgba(17,17,17,0.12)] hover:bg-[#262626] hover:border-[#262626] active:bg-[#0A0A0A]",
    secondary:
      "bg-white text-[#111111] border border-neutral-200/90 shadow-[0_1px_2px_rgba(17,17,17,0.04)] hover:border-neutral-300 hover:bg-neutral-50 active:bg-neutral-100",
    soft:
      "bg-neutral-100 text-[#111111] border border-transparent hover:bg-neutral-200/75 active:bg-neutral-200",
    ghost:
      "bg-transparent text-neutral-600 border border-transparent hover:bg-neutral-100 hover:text-[#111111] active:bg-neutral-200/60",
    danger:
      "bg-red-600 text-white border border-red-600 shadow-[0_1px_2px_rgba(185,28,28,0.16)] hover:bg-red-700",
  }[variant];

  const sizeClasses = {
    xs: "h-7.5 px-3 text-[12px] rounded-full gap-1.5",
    sm: "h-8.5 px-3.5 text-[12.5px] rounded-full gap-1.5",
    md: "h-10 px-4 text-[13.5px] rounded-xl gap-2",
    lg: "h-11 px-5 text-[14px] rounded-2xl gap-2",
    icon: "h-9 w-9 rounded-xl p-0",
  }[size];

  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.965 }}
      transition={{ type: "spring", stiffness: 520, damping: 32 }}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap font-medium tracking-[-0.01em] select-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-45",
        variantClasses,
        sizeClasses,
        className
      )}
      {...props}
    >
      {statusKey ? (
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={statusKey}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {children}
          </motion.span>
        </AnimatePresence>
      ) : (
        children
      )}
    </motion.button>
  );
}
