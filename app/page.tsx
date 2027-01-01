"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Flame,
  Mic,
  Pause,
  Play,
  Sparkles,
  Sun,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { FlipCard } from "@/components/ui/FlipCard";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { SpringButton } from "@/components/ui/SpringButton";
import { useAuth } from "@/lib/useAuth";

const HERO_WAVE = [28, 52, 74, 44, 88, 62, 95, 58, 40, 76, 54, 68, 38, 26];
const STORY_WAVE = [
  24, 42, 68, 50, 86, 62, 94, 72, 48, 82, 58, 76, 44, 64, 90, 68, 52, 74, 42, 32, 56, 40, 28,
];

export default function LandingPage() {
  const { user } = useAuth();
  const [demoPlaying, setDemoPlaying] = useState(false);

  return (
    <div className="min-h-dvh bg-[#FAFAFA] text-[#111111]">
      {/* Sticky Editorial Glass Header */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/75 bg-[#FAFAFA]/85 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="keep27 home">
            <BrandMark size={28} />
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-neutral-500 sm:flex">
            <a href="#inside" className="transition-colors hover:text-[#111111]">
              Inside
            </a>
            <a href="#voice" className="transition-colors hover:text-[#111111]">
              Voice Notes
            </a>
            <a href="#recap" className="transition-colors hover:text-[#111111]">
              Weekly Recap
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

      {/* Hero Section with Layered Editorial Photography & Live Card */}
      <section className="relative overflow-hidden border-b border-neutral-200/70">
        <div className="mx-auto grid max-w-5xl items-center gap-12 px-4 py-12 sm:px-6 sm:py-18 lg:grid-cols-12 lg:gap-10">
          {/* Left: Warm, human editorial copy */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200/90 bg-white px-3.5 py-1 text-[12px] font-medium text-neutral-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <Sun className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
              A quiet home for your days
            </div>

            <h1 className="mt-5 text-[40px] leading-[1.05] font-semibold tracking-[-0.038em] text-[#111111] sm:text-[54px]">
              Keep the days you actually lived.
            </h1>

            <p className="mt-4 max-w-md text-[16px] leading-relaxed text-neutral-600 sm:text-[17px]">
              Write down the small wins before they slip away, talk out your day when you&apos;re
              too tired to type, keep gentle promises to yourself, and look back on every week.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={user ? "/app" : "/auth"}>
                <SpringButton size="lg">
                  {user ? "Open your journal" : "Start your journal"}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </SpringButton>
              </Link>
              <a href="#inside">
                <SpringButton variant="secondary" size="lg">
                  See how it feels
                </SpringButton>
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-neutral-500">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.8} />
                Private by default
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.8} />
                Yours on every device
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.8} />
                Free to begin
              </span>
            </div>
          </motion.div>

          {/* Right: Editorial Photography Stage + Floating Voice Pill + Interactive Card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 28, delay: 0.08 }}
            className="relative mx-auto w-full max-w-[440px] lg:col-span-6"
          >
            {/* Sunlit editorial photograph */}
            <div className="relative aspect-[4/4.7] w-full overflow-hidden rounded-[32px] border border-neutral-200/90 bg-neutral-100 shadow-[0_24px_60px_-22px_rgba(17,17,17,0.22)]">
              <img
                src="/images/hero-editorial.jpg"
                alt="An open cotton-paper journal, charcoal pen, and ceramic cup in warm morning sunlight"
                className="h-full w-full object-cover object-center"
              />
              {/* Soft subtle gradient at bottom so floating card reads effortlessly */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 via-black/10 to-transparent" />

              {/* Floating Voice Note Pill (top-left) */}
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, type: "spring", stiffness: 320, damping: 28 }}
                className="absolute top-4 left-4 right-4 flex items-center justify-between gap-3 rounded-2xl border border-white/65 bg-white/88 px-3.5 py-2.5 shadow-[0_10px_28px_-8px_rgba(17,17,17,0.18)] backdrop-blur-md sm:right-auto"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#111111] text-[#FAFAFA]">
                    <Mic className="h-3.5 w-3.5" strokeWidth={1.7} />
                  </span>
                  <div>
                    <p className="text-[12px] leading-none font-semibold text-[#111111]">
                      Evening walk note
                    </p>
                    <p className="mt-0.5 text-[10.5px] tabular-nums text-neutral-500">
                      01:42 · Today
                    </p>
                  </div>
                </div>
                <div className="flex h-5 items-center gap-[2.5px] pl-1" aria-hidden="true">
                  {HERO_WAVE.map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${Math.max(4, Math.round((h / 100) * 18))}px` }}
                      className={`w-[2.5px] rounded-full ${
                        i < 9 ? "bg-[#111111]" : "bg-neutral-300"
                      }`}
                    />
                  ))}
                </div>
              </motion.div>

              {/* Floating Interactive Keepsake Card (bottom foreground) */}
              <div className="absolute inset-x-3.5 bottom-3.5">
                <FlipCard
                  minHeight="min-h-[205px]"
                  frontHint="Turn card"
                  backHint="Today's page"
                  ariaLabel="Interactive keep27 card — click to turn between today's page and this week's recap"
                  front={
                    <div className="flex h-full flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                          Today&apos;s page
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200/80 bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[#111111]">
                          <Flame className="h-3 w-3" strokeWidth={1.7} />
                          27 days
                        </span>
                      </div>

                      <p className="mt-2.5 text-[15.5px] leading-snug font-semibold tracking-[-0.02em] text-[#111111]">
                        &ldquo;What quiet moment made today feel worthwhile?&rdquo;
                      </p>

                      <div className="mt-3 space-y-1.5 border-t border-neutral-100 pt-2.5">
                        {[
                          "Finished my chapter before lunch",
                          "Walked 25 minutes in the afternoon sun",
                        ].map((win) => (
                          <div
                            key={win}
                            className="flex items-center gap-2 text-[12px] text-neutral-600"
                          >
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#111111]" />
                            <span className="truncate">{win}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  }
                  back={
                    <div className="flex h-full flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                          This week&apos;s keepsake
                        </span>
                        <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white">
                          Calm week
                        </span>
                      </div>

                      <div className="mt-2">
                        <p className="text-[34px] leading-none font-semibold tracking-[-0.04em] tabular-nums text-white">
                          14 Wins
                        </p>
                        <p className="mt-1.5 text-[12.5px] text-neutral-400">
                          5 voice reflections · 4 promises kept
                        </p>
                      </div>
                    </div>
                  }
                />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Section 1: Visual Product Walkthrough — Inside keep27 */}
      <section id="inside" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-22">
        <div className="max-w-xl">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
            Made for ordinary days
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[#111111] sm:text-[36px]">
            Notice what went right, before the week rushes past.
          </h2>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {/* Visual Card 1: Daily Wins */}
          <div className="k27-card flex flex-col justify-between rounded-[28px] p-6 sm:p-7">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.07em] text-neutral-400">
                <Sparkles className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                Daily wins
              </span>
              <h3 className="mt-2.5 text-[20px] font-semibold tracking-[-0.025em] text-[#111111]">
                Remember the good parts
              </h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-neutral-500">
                Not every day needs a long essay. Capture a quick sentence whenever something
                small goes right, and watch your days add up.
              </p>
            </div>

            {/* Live visual mockup of Today's Wins */}
            <div className="mt-6 rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-4">
              <div className="flex items-center justify-between border-b border-neutral-200/70 pb-2.5 text-[12px]">
                <span className="font-semibold text-[#111111]">Today&apos;s Wins</span>
                <span className="tabular-nums text-neutral-400">3 kept</span>
              </div>
              <ul className="mt-3 space-y-2.5">
                {[
                  { text: "Made breakfast at home instead of rushing out", time: "8:20 AM" },
                  { text: "Wrapped up the presentation with time to spare", time: "1:15 PM" },
                  { text: "Called Mom on the walk back", time: "6:05 PM" },
                ].map((item) => (
                  <li key={item.text} className="flex items-start justify-between gap-3">
                    <span className="flex items-start gap-2.5 text-[13px] text-[#111111]">
                      <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#111111]" />
                      <span>{item.text}</span>
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-neutral-400">
                      {item.time}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Visual Card 2: Gentle Promises / Goals */}
          <div className="k27-card flex flex-col justify-between rounded-[28px] p-6 sm:p-7">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.07em] text-neutral-400">
                <Check className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.8} />
                Gentle goals
              </span>
              <h3 className="mt-2.5 text-[20px] font-semibold tracking-[-0.025em] text-[#111111]">
                Keep promises to yourself
              </h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-neutral-500">
                Track daily habits, weekly rhythms, and long-term milestones calmly—without loud
                badges, alarms, or guilt.
              </p>
            </div>

            {/* Live visual mockup of Goal Rings */}
            <div className="mt-6 space-y-2.5 rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-4">
              {[
                { title: "20 minutes outside in daylight", meta: "12d rhythm", ratio: 1, label: "✓" },
                { title: "Four focused hours each week", meta: "3 of 4", ratio: 0.75, label: "75%" },
                { title: "Read 12 books this year", meta: "5 of 12", ratio: 0.42, label: "42%" },
              ].map((goal) => (
                <div
                  key={goal.title}
                  className="flex items-center gap-3 rounded-xl border border-neutral-200/70 bg-white px-3.5 py-2.5"
                >
                  <ProgressRing ratio={goal.ratio} size={36} strokeWidth={2.2} label={goal.label} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-[#111111]">{goal.title}</p>
                    <p className="text-[11px] tabular-nums text-neutral-400">{goal.meta}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Voice Notes Editorial Story with Photography */}
      <section id="voice" className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 sm:pb-22">
        <div className="k27-card overflow-hidden rounded-[30px]">
          <div className="grid items-center lg:grid-cols-12">
            {/* Editorial photo */}
            <div className="relative aspect-[16/10] w-full bg-neutral-100 lg:col-span-7 lg:aspect-auto lg:h-full">
              <img
                src="/images/calm-moment.jpg"
                alt="Late afternoon light across wireless headphones, a ceramic mug, and a potted olive branch"
                className="h-full w-full object-cover"
              />
            </div>

            {/* Copy + Interactive Visual Audio Player */}
            <div className="p-6 sm:p-8 lg:col-span-5">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.07em] text-neutral-400">
                <Mic className="h-3.5 w-3.5 text-[#111111]" strokeWidth={1.6} />
                Voice journal
              </span>
              <h2 className="mt-2.5 text-[24px] leading-tight font-semibold tracking-[-0.03em] text-[#111111] sm:text-[28px]">
                Some days are easier spoken than typed.
              </h2>
              <p className="mt-3 text-[14px] leading-relaxed text-neutral-500">
                Press record on an evening walk or right before sleep. Your voice stays paired
                with the day it happened, ready to listen back months later.
              </p>

              {/* Interactive visual waveform card */}
              <div className="mt-6 rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-3.5">
                <div className="flex items-center gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setDemoPlaying((p) => !p)}
                    aria-label={demoPlaying ? "Pause sample animation" : "Preview voice note"}
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#111111] text-[#FAFAFA]"
                  >
                    {demoPlaying ? (
                      <Pause className="h-3.5 w-3.5 fill-current" strokeWidth={1.5} />
                    ) : (
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" strokeWidth={1.5} />
                    )}
                  </motion.button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#111111]">Sunday evening walk</span>
                      <span className="tabular-nums text-neutral-400">
                        {demoPlaying ? "00:46 / 01:38" : "01:38"}
                      </span>
                    </div>
                    <div className="mt-2 flex h-6 items-center gap-[3px]" aria-hidden="true">
                      {STORY_WAVE.map((h, i) => (
                        <motion.span
                          key={i}
                          animate={
                            demoPlaying
                              ? {
                                  height: [
                                    `${Math.max(22, h)}%`,
                                    `${Math.max(22, ((h + 31) % 85) + 15)}%`,
                                    `${Math.max(22, h)}%`,
                                  ],
                                }
                              : { height: `${Math.max(22, h)}%` }
                          }
                          transition={
                            demoPlaying
                              ? {
                                  repeat: Infinity,
                                  duration: 0.9 + (i % 4) * 0.15,
                                  ease: "easeInOut",
                                }
                              : { duration: 0.2 }
                          }
                          className={`flex-1 rounded-full ${
                            i < 11 ? "bg-[#111111]" : "bg-neutral-300"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Weekly & Monthly Keepsake Recap */}
      <section id="recap" className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 sm:pb-22">
        <div className="grid items-center gap-8 rounded-[30px] border border-neutral-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_10px_28px_-14px_rgba(0,0,0,0.07)] sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
              Weekly &amp; monthly recap
            </span>
            <h2 className="mt-2 text-[26px] leading-tight font-semibold tracking-[-0.03em] text-[#111111] sm:text-[32px]">
              Look back on how far you&apos;ve actually come.
            </h2>
            <p className="mt-3 text-[14.5px] leading-relaxed text-neutral-500">
              At the end of every week and month, keep27 gathers your favorite wins, your spoken
              reflections, your mood patterns, and the habits you kept—so you can feel the
              progress you made in real life.
            </p>
            <div className="mt-6">
              <Link href={user ? "/app" : "/auth"}>
                <SpringButton variant="secondary" size="md">
                  See your own recap
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                </SpringButton>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <FlipCard
              minHeight="min-h-[230px]"
              frontHint="Turn for highlights"
              backHint="Back to summary"
              ariaLabel="Interactive monthly recap keepsake card"
              front={
                <div className="flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                      This month
                    </span>
                    <span className="rounded-full border border-neutral-200/80 bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[#111111]">
                      22 days kept
                    </span>
                  </div>

                  <div className="my-3">
                    <p className="text-[40px] leading-none font-semibold tracking-[-0.04em] tabular-nums text-[#111111]">
                      48 Wins
                    </p>
                    <p className="mt-2 text-[13px] text-neutral-500">
                      Most frequent tone: <span className="font-medium text-[#111111]">Calm &amp; focused</span>
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11.5px] text-neutral-500">
                      <span>Habits kept</span>
                      <span className="font-medium tabular-nums text-[#111111]">86%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                      <div className="h-full w-[86%] rounded-full bg-[#111111]" />
                    </div>
                  </div>
                </div>
              }
              back={
                <div className="flex h-full flex-col justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
                    Moments worth keeping
                  </span>
                  <ul className="mt-3 space-y-2.5 text-[13px] text-neutral-100">
                    <li className="flex items-start gap-2.5">
                      <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                      <span>Finished my personal project before the weekend</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                      <span>Ran 5k on a cold Tuesday morning without skipping</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                      <span>Kept 14 minutes of voice reflections across 8 walks</span>
                    </li>
                  </ul>
                </div>
              }
            />
          </div>
        </div>
      </section>

      {/* Quiet Closing CTA */}
      <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="k27-dot-grid-dark relative overflow-hidden rounded-[30px] border border-neutral-800 bg-[#111111] px-6 py-14 text-center text-[#FAFAFA] shadow-[0_24px_56px_-20px_rgba(17,17,17,0.45)] sm:px-12">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
            <BookOpen className="h-5 w-5 text-white" strokeWidth={1.5} />
          </div>
          <h2 className="mt-4 text-[28px] font-semibold tracking-[-0.03em] sm:text-[38px]">
            Your days deserve to be remembered.
          </h2>
          <p className="mx-auto mt-2.5 max-w-md text-[15px] leading-relaxed text-neutral-400">
            Open keep27 whenever you have two quiet minutes—on your phone or at your desk. Your
            pages stay private and right where you left them.
          </p>
          <div className="mt-7 flex justify-center">
            <Link href={user ? "/app" : "/auth"}>
              <SpringButton
                variant="secondary"
                size="lg"
                className="border-white/20 bg-white text-[#111111] hover:bg-neutral-100"
              >
                {user ? "Open keep27" : "Begin today — free"}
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
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link href="/auth" className="hover:text-[#111111]">
              Sign up
            </Link>
            <Link href="/app" className="hover:text-[#111111]">
              Journal
            </Link>
            <Link href="/privacy" className="hover:text-[#111111]">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[#111111]">
              Terms
            </Link>
            <span>© {new Date().getFullYear()} keep27</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
