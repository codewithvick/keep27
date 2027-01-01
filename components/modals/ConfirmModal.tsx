"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { SpringButton } from "@/components/ui/SpringButton";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  loadingLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

/**
 * Custom animated confirmation dialog replacing browser confirm().
 * Automatically handles async confirmations with instant disabled + spinner feedback.
 */
export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  loadingLabel,
  cancelLabel = "Cancel",
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setBusy(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  const resolvedLoadingLabel =
    loadingLabel || (destructive ? "Deleting..." : "Working...");

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-5"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-desc"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={busy ? undefined : onCancel}
            className="fixed inset-0 bg-neutral-950/30 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 6 }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
            className="relative z-10 w-full max-w-[340px] rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-[0_20px_48px_rgba(0,0,0,0.14)]"
          >
            <h3
              id="confirm-title"
              className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#111111]"
            >
              {title}
            </h3>
            <p
              id="confirm-desc"
              className="mt-1.5 text-[13.5px] leading-relaxed text-neutral-500"
            >
              {description}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <SpringButton
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={onCancel}
              >
                {cancelLabel}
              </SpringButton>
              <SpringButton
                variant={destructive ? "danger" : "primary"}
                size="sm"
                disabled={busy}
                statusKey={busy ? "busy" : "idle"}
                onClick={() => void handleConfirm()}
              >
                {busy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.9} />
                    {resolvedLoadingLabel}
                  </>
                ) : (
                  confirmLabel
                )}
              </SpringButton>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
