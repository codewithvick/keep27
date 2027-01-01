"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, BookOpen } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { SpringButton } from "@/components/ui/SpringButton";

interface NotFoundViewProps {
  title?: string;
  description?: string;
}

/**
 * Minimalist editorial 404 experience matching keep27's calm identity.
 * Used globally via app/not-found.tsx and as a silent gate on /hq for non-admin visitors.
 */
export function NotFoundView({
  title = "This page wasn't kept.",
  description = "The link you followed doesn't exist or may have moved. Your journal and goals are right where you left them.",
}: NotFoundViewProps) {
  return (
    <div className="k27-dot-grid flex min-h-dvh flex-col bg-[#FAFAFA] px-4 py-8 text-[#111111]">
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link href="/" aria-label="keep27 home">
          <BrandMark size={28} />
        </Link>
        <span className="rounded-full border border-neutral-200/80 bg-white px-2.5 py-1 text-[11px] font-medium tabular-nums text-neutral-400">
          Error 404
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 items-center py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 360, damping: 32 }}
          className="k27-card w-full rounded-[28px] p-7 text-center"
        >
          {/* Minimal notched bookmark-page 404 mark */}
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] border border-neutral-200/90 bg-[#FAFAFA]">
            <svg viewBox="0 0 40 40" className="h-9 w-9" fill="none" aria-hidden="true">
              <path
                d="M10 6h14l8 8v20a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"
                stroke="#111111"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M24 6v8h8"
                stroke="#111111"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="22" r="1.4" fill="#111111" />
              <circle cx="24" cy="22" r="1.4" fill="#111111" />
              <path
                d="M16 28c1.3-1.2 2.6-1.8 4-1.8s2.7.6 4 1.8"
                stroke="#111111"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-400">
            404 · Page not found
          </p>
          <h1 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em] text-[#111111]">
            {title}
          </h1>
          <p className="mx-auto mt-2 max-w-[300px] text-[13.5px] leading-relaxed text-neutral-500">
            {description}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <Link href="/app">
              <SpringButton size="md">
                <BookOpen className="h-4 w-4" strokeWidth={1.65} />
                Open Journal
              </SpringButton>
            </Link>
            <Link href="/">
              <SpringButton variant="secondary" size="md">
                <ArrowLeft className="h-4 w-4" strokeWidth={1.65} />
                Back Home
              </SpringButton>
            </Link>
          </div>
        </motion.div>
      </main>

      <footer className="mx-auto flex w-full max-w-md items-center justify-center gap-4 text-[11.5px] text-neutral-400">
        <span>keep27</span>
        <span>·</span>
        <Link href="/privacy" className="hover:text-[#111111]">
          Privacy
        </Link>
        <span>·</span>
        <Link href="/terms" className="hover:text-[#111111]">
          Terms
        </Link>
      </footer>
    </div>
  );
}
