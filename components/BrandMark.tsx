"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export function BrandMark({
  size = 28,
  showWordmark = true,
  className,
}: BrandMarkProps) {
  return (
    <div className={cn("inline-flex items-center gap-2 select-none", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="#111111" />
        <path
          d="M8.5 7.5H19.8L23.5 11.2V22.5C23.5 23.6046 22.6046 24.5 21.5 24.5H10.5C9.39543 24.5 8.5 23.6046 8.5 22.5V7.5Z"
          stroke="#FAFAFA"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M19.5 7.5V11.5H23.5"
          stroke="#FAFAFA"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11.6 15.1C11.6 14.15 12.3 13.5 13.25 13.5C14.15 13.5 14.8 14.1 14.8 14.9C14.8 15.65 14.35 16.15 13.4 16.95L11.6 18.55H15.0"
          stroke="#FAFAFA"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16.9 13.55H20.35L17.95 18.6"
          stroke="#FAFAFA"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12.1" cy="21.3" r="1.05" fill="#FAFAFA" />
        <path
          d="M14.7 21.3H19.8"
          stroke="#FAFAFA"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeOpacity="0.72"
        />
      </svg>
      {showWordmark && (
        <span className="text-[16px] font-semibold tracking-[-0.03em] text-[#111111]">
          keep<span className="tabular-nums">27</span>
        </span>
      )}
    </div>
  );
}
