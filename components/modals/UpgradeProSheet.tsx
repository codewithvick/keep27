"use client";

import React, { useState } from "react";
import { Check, CheckCircle2, Crown, Mic, ShieldCheck, Sparkles } from "lucide-react";
import { BottomSheet } from "./BottomSheet";
import { SpringButton } from "@/components/ui/SpringButton";
import type { BillingCycle, PlanTier } from "@/lib/types";
import { cn } from "@/lib/utils";

interface UpgradeProSheetProps {
  open: boolean;
  onClose: () => void;
  plan?: PlanTier;
  proRequestedAt?: string;
  proBillingCycle?: BillingCycle;
  onRequestPro: (cycle: BillingCycle) => void;
}

const PRO_PERKS = [
  {
    icon: Mic,
    title: "Unlimited daily voice notes",
    desc: "Record as many thoughts as your day holds—no 5-note daily cap.",
  },
  {
    icon: Sparkles,
    title: "Longer 5-minute recordings",
    desc: "Take your time speaking through big moments instead of stopping at 2 minutes.",
  },
  {
    icon: ShieldCheck,
    title: "Priority cloud keepsakes",
    desc: "Private cross-device audio backup and deeper yearly chapter recaps.",
  },
];

export function UpgradeProSheet({
  open,
  onClose,
  plan = "free",
  proRequestedAt,
  proBillingCycle,
  onRequestPro,
}: UpgradeProSheetProps) {
  const [cycle, setCycle] = useState<BillingCycle>(proBillingCycle || "yearly");
  const isPro = plan === "pro";

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={isPro ? "keep27 Pro" : "Upgrade to keep27 Pro"}
      subtitle={
        isPro
          ? "Your Pro membership is active."
          : "More room for your voice, stories, and yearly keepsakes."
      }
    >
      <div className="space-y-4">
        {/* Hero plan card */}
        <div className="k27-dot-grid-dark rounded-[22px] border border-neutral-800 bg-[#111111] p-4.5 text-[#FAFAFA]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white">
              <Crown className="h-3 w-3" strokeWidth={1.7} />
              keep27 Pro
            </span>
            {isPro ? (
              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                Active
              </span>
            ) : (
              <span className="text-[11px] text-neutral-400">Early supporter pricing</span>
            )}
          </div>

          {!isPro && (
            <>
              {/* Billing cycle toggle */}
              <div className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-white/10 bg-white/[0.06] p-1">
                {(
                  [
                    { id: "yearly", label: "Yearly · Save 25%" },
                    { id: "monthly", label: "Monthly" },
                  ] as const
                ).map((item) => {
                  const active = cycle === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCycle(item.id)}
                      style={
                        active
                          ? { backgroundColor: "#FFFFFF", color: "#111111" }
                          : undefined
                      }
                      className={cn(
                        "cursor-pointer rounded-full py-1.5 text-[12px] font-medium transition-colors",
                        active ? "bg-white text-[#111111]" : "text-neutral-300 hover:text-white"
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-[32px] leading-none font-semibold tracking-[-0.03em] tabular-nums text-white">
                  {cycle === "yearly" ? "$3" : "$4"}
                </span>
                <span className="text-[13px] text-neutral-400">
                  / month {cycle === "yearly" ? "· billed $36 yearly" : "· billed monthly"}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Perks list */}
        <ul className="space-y-2.5">
          {PRO_PERKS.map((perk) => {
            const Icon = perk.icon;
            return (
              <li
                key={perk.title}
                className="flex items-start gap-3 rounded-2xl border border-neutral-200/75 bg-[#FAFAFA] p-3"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-neutral-200/80 bg-white text-[#111111]">
                  <Icon className="h-4 w-4" strokeWidth={1.6} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium text-[#111111]">{perk.title}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-neutral-500">
                    {perk.desc}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        {isPro ? (
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-center text-[12.5px] font-medium text-emerald-900">
            Thank you for supporting keep27. Every Pro feature is unlocked on your account.
          </div>
        ) : proRequestedAt ? (
          <div className="space-y-3 rounded-2xl border border-neutral-200/80 bg-[#FAFAFA] p-3.5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" strokeWidth={1.7} />
              <div>
                <p className="text-[13px] font-semibold text-[#111111]">
                  Pro upgrade request sent
                </p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-neutral-500">
                  You&apos;re on the priority activation list ({proBillingCycle || cycle} plan).
                  Once activated, your unlimited voice notes unlock automatically.
                </p>
              </div>
            </div>
            {proBillingCycle !== cycle && (
              <SpringButton
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => onRequestPro(cycle)}
              >
                Switch preference to {cycle === "yearly" ? "Yearly ($36/yr)" : "Monthly ($4/mo)"}
              </SpringButton>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <SpringButton
              size="lg"
              className="w-full"
              onClick={() => onRequestPro(cycle)}
            >
              <Check className="h-4 w-4" strokeWidth={1.9} />
              Request Pro upgrade ({cycle === "yearly" ? "$36/yr" : "$4/mo"})
            </SpringButton>
            <p className="text-center text-[11.5px] text-neutral-400">
              No card charged today—we&apos;ll notify you as soon as your Pro access is activated.
            </p>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
