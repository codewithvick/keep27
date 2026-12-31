"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Cloud,
  Flame,
  Layers,
  Mic,
  Smartphone,
  Sparkles,
  Target,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { FlipCard } from "@/components/ui/FlipCard";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { SpringButton } from "@/components/ui/SpringButton";
import { useAuth } from "@/lib/useAuth";

const DEMO_WAVEFORM = [28, 46, 72, 48, 86, 62, 92, 58, 42, 78, 52, 68, 40, 26, 56, 74, 44, 30];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-dvh bg-[#FAFAFA] text-[#111111]">
      {/* Sticky Editorial Glass Header */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/75 bg-[#FAFAFA]/85 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="keep27 home">
            <BrandMark size={28} />
          </Link>

          <nav className="hidden items-center gap-6 text-[13px] font-medium text-neutral-500 sm:flex">
            <a href="#features" className="transition-colors hover:text-[#111111]">
              Features
            </a>
            <a href="#recaps" className="transition-colors hover:text-[#111111]">
              Recaps
            </a>
            <a href="#pwa" className="transition-colors hover:text-[#111111]">
              Offline PWA
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <Link href="/app">
                <SpringButton size="sm">
                  Open journal
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                </SpringButton>
              </Link>
            ) : (
              <>
                <Link href="/auth">
                  <SpringButton variant="ghost" size="sm">
                    Sign in
                  </SpringButton>
                </Link>
                <Link href="/auth">
                  <SpringButton size="sm">
                    Start keeping
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                  </SpringButton>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="k27-dot-grid relative overflow-hidden border-b border-neutral-200/70">
        <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12">
          {/* Editorial Copy */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200/90 bg-white px-3 py-1 text-[12px] font-medium text-neutral-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#111111]" />
              Minimalist daily journal · Voice notes · Recaps
            </div>

            <h1 className="mt-5 text-[40px] leading-[1.06] font-semibold tracking-[-0.038em] text-[#111111] sm:text-[54px]">
              Keep the days you actually lived.
            </h1>

            <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-neutral-600 sm:text-[17px]">
              A calm, mobile-first journal for 1-tap daily wins, voice reflections of what you
              did today, quiet goal keeping, and flip-card recaps—synced to the cloud and ready
              offline.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={user ? "/app" : "/auth"}>
                <SpringButton size="lg">
                  {user ? "Open your journal" : "Create free account"}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </SpringButton>
              </Link>
              <a href="#features">
                <SpringButton variant="secondary" size="lg">
                  Explore features
                </SpringButton>
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-neutral-500">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.8} />
                Installable PWA (iOS &amp; Android)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.8} />
                Voice recordings synced privately
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.8} />
                Weekly &amp; monthly recaps
              </span>
            </div>
          </motion.div>

          {/* Interactive 3D Flip Card Hero Showcase */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 28, delay: 0.08 }}
            className="mx-auto w-full max-w-[380px] lg:col-span-5"
          >
            <FlipCard
              minHeight="min-h-[340px]"
              frontHint="Tap to flip to Recap"
              backHint="Flip to Today"
              ariaLabel="Interactive keep27 demo card — click to flip between Today and Weekly Recap"
              front={
                <div className="flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                      TODAY · DAY 27
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200/80 bg-[#FAFAFA] px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums text-[#111111]">
                      <Flame className="h-3 w-3" strokeWidth={1.7} />
                      27d
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="text-[18px] leading-snug font-semibold tracking-[-0.025em] text-[#111111]">
                      &ldquo;What quiet moment made today feel worthwhile?&rdquo;
                    </p>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-neutral-100 pt-3.5">
                    {[
                      "Shipped the new mobile shell before lunch",
                      "Walked 25 minutes outside without headphones",
                      "Recorded a 1m 42s evening voice reflection",
                    ].map((win) => (
                      <div key={win} className="flex items-start gap-2 text-[12.5px] text-neutral-700">
                        <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#111111]" />
                        <span>{win}</span>
                      </div>
                    ))}
                  </div>
                </div>
              }
              back={
                <div className="flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                      WEEKLY RECAP
                    </span>
                    <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-white">
                      92% rhythm
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="text-[42px] leading-none font-semibold tracking-[-0.04em] tabular-nums text-white">
                      14 Wins
                    </p>
                    <p className="mt-1.5 text-[13px] text-neutral-400">
                      5 voice memos · 4 goals kept · Tone: Calm
                    </p>
                  </div>

                  {/* Mini waveform */}
                  <div className="mt-4 flex h-11 items-center gap-[4px] rounded-2xl border border-white/10 bg-white/[0.06] px-3.5">
                    {DEMO_WAVEFORM.map((h, i) => (
                      <span
                        key={i}
                        style={{ height: `${Math.round((h / 100) * 26)}px` }}
                        className={`flex-1 rounded-full ${
                          i < 11 ? "bg-white" : "bg-white/30"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              }
            />
          </motion.div>
        </div>
      </section>

      {/* Bento Feature Grid */}
      <section id="features" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-xl">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
            Designed for daily calm
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[#111111] sm:text-[34px]">
            Everything you need to remember your days, nothing that gets in the way.
          </h2>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Feature 1: 1-tap Wins */}
          <div className="k27-card rounded-[24px] p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] text-[#111111]">
              <Sparkles className="h-4.5 w-4.5" strokeWidth={1.6} />
            </span>
            <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.02em] text-[#111111]">
              1-Tap Daily Wins
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-500">
              Type a line, press enter, and keep a timestamped achievement before the day blurs
              together.
            </p>
          </div>

          {/* Feature 2: Voice Journal */}
          <div className="k27-card rounded-[24px] p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] text-[#111111]">
              <Mic className="h-4.5 w-4.5" strokeWidth={1.6} />
            </span>
            <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.02em] text-[#111111]">
              Voice Reflections
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-500">
              Too tired to type? Record what you did today with live waveforms, optional speech
              transcripts, and a custom minimalist player.
            </p>
          </div>

          {/* Feature 3: Goal Setter & Keeper */}
          <div className="k27-card rounded-[24px] p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] text-[#111111]">
                <Target className="h-4.5 w-4.5" strokeWidth={1.6} />
              </span>
              <ProgressRing ratio={0.75} size={40} strokeWidth={2.5} label="75%" />
            </div>
            <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.02em] text-[#111111]">
              Goals &amp; Habits
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-500">
              Track daily habits, weekly cadences, and long-term milestones with hairline rings
              and tactile check-offs.
            </p>
          </div>

          {/* Feature 4: Recap Flip Cards */}
          <div id="recaps" className="k27-card rounded-[24px] p-6 sm:col-span-2">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div className="max-w-md">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] text-[#111111]">
                  <Layers className="h-4.5 w-4.5" strokeWidth={1.6} />
                </span>
                <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.02em] text-[#111111]">
                  Weekly &amp; Monthly Flip-Card Recaps
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-500">
                  Flip through tactile 3D recap cards summarizing your wins, mood patterns, voice
                  minutes, and where your attention actually went.
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-2 rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-4 sm:w-52">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-neutral-500">This week</span>
                  <span className="font-semibold tabular-nums text-[#111111]">7 / 7 days</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200/80">
                  <div className="h-full w-[88%] rounded-full bg-[#111111]" />
                </div>
                <p className="text-[11.5px] text-neutral-500">
                  Cloud-backed so every recap stays intact across devices.
                </p>
              </div>
            </div>
          </div>

          {/* Feature 5: Cloud + Offline PWA */}
          <div id="pwa" className="k27-card rounded-[24px] p-6">
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] text-[#111111]">
                <Cloud className="h-4.5 w-4.5" strokeWidth={1.6} />
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] text-[#111111]">
                <Smartphone className="h-4.5 w-4.5" strokeWidth={1.6} />
              </span>
            </div>
            <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.02em] text-[#111111]">
              Cloud Sync + Offline PWA
            </h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-500">
              Backed by Firebase Auth, Firestore, and Storage with local IndexedDB caching so it
              feels instant on your phone even offline.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom CTA Band */}
      <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="k27-dot-grid-dark relative overflow-hidden rounded-[28px] border border-neutral-800 bg-[#111111] px-6 py-12 text-center text-[#FAFAFA] shadow-[0_24px_56px_-20px_rgba(17,17,17,0.45)] sm:px-12">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
            <BookOpen className="h-5 w-5 text-white" strokeWidth={1.5} />
          </div>
          <h2 className="mt-4 text-[28px] font-semibold tracking-[-0.03em] sm:text-[36px]">
            Start keeping today.
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[14.5px] leading-relaxed text-neutral-400">
            Create your free account in seconds. Log your first win, record a quick voice note,
            and install keep27 right to your home screen.
          </p>
          <div className="mt-6 flex justify-center">
            <Link href={user ? "/app" : "/auth"}>
              <SpringButton
                variant="secondary"
                size="lg"
                className="border-white/20 bg-white text-[#111111] hover:bg-neutral-100"
              >
                {user ? "Open keep27" : "Get started free"}
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </SpringButton>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-200/70 py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 text-[12.5px] text-neutral-500 sm:flex-row sm:px-6">
          <BrandMark size={22} />
          <div className="flex items-center gap-5">
            <Link href="/auth" className="hover:text-[#111111]">
              Sign up
            </Link>
            <Link href="/app" className="hover:text-[#111111]">
              Journal
            </Link>
            <span>© {new Date().getFullYear()} keep27</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
