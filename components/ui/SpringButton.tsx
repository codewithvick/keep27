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
 * amicro.dev-inspired tactile button with specular top highlight,
 * crisp micro-border depth, interruptible spring press, and
 * layout-shift-free animated label transitions.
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
      "bg-gradient-to-b from-[#232323] to-[#111111] text-[#FAFAFA] border border-[#0D0D0D] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_1px_2px_rgba(0,0,0,0.22),0_4px_12px_-4px_rgba(0,0,0,0.2)] hover:from-[#2C2C2C] hover:to-[#171717] active:shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)]",
    secondary:
      "bg-gradient-to-b from-[#FFFFFF] to-[#FAFAFA] text-[#111111] border border-neutral-200/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_1px_2px_rgba(17,17,17,0.05)] hover:border-neutral-300 hover:to-[#F4F4F5] active:bg-neutral-100",
    soft:
      "bg-neutral-100/90 text-[#111111] border border-neutral-200/60 hover:bg-neutral-200/75 active:bg-neutral-200",
    ghost:
      "bg-transparent text-neutral-600 border border-transparent hover:bg-neutral-100/90 hover:text-[#111111] active:bg-neutral-200/60",
    danger:
      "bg-gradient-to-b from-red-500 to-red-600 text-white border border-red-700/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(185,28,28,0.25)] hover:from-red-600 hover:to-red-700",
  }[variant];

  const sizeClasses = {
    xs: "h-7 px-2.5 text-[11.5px] rounded-full gap-1.5",
    sm: "h-8.5 px-3.5 text-[12.5px] rounded-xl gap-1.5",
    md: "h-10 px-4.5 text-[13.5px] rounded-xl gap-2",
    lg: "h-11.5 px-5.5 text-[14px] rounded-2xl gap-2",
    icon: "h-9 w-9 rounded-xl p-0",
  }[size];

  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -0.5 }}
      whileTap={disabled ? undefined : { scale: 0.968, y: 0.5 }}
      transition={{ type: "spring", stiffness: 540, damping: 30, mass: 0.65 }}
      className={cn(
        "relative inline-flex cursor-pointer items-center justify-center font-medium tracking-[-0.012em] select-none transition-[background,border-color,box-shadow,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-45",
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
            initial={{ opacity: 0, y: 5, filter: "blur(2px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -5, filter: "blur(2px)" }}
            transition={{ type: "spring", stiffness: 480, damping: 30 }}
            className="inline-flex items-center gap-1.5"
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
