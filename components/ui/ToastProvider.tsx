"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, Info } from "lucide-react";

type ToastTone = "default" | "success" | "error";

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, tone: ToastTone = "success") => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-1), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 mx-auto flex max-w-md flex-col items-center gap-2 px-4 pt-[max(0.85rem,env(safe-area-inset-top))]"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 480, damping: 32, mass: 0.7 }}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-neutral-800/10 bg-[#111111] px-3.5 py-2 text-[13px] font-medium tracking-[-0.01em] text-[#FAFAFA] shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
            >
              {toast.tone === "success" && (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/15">
                  <Check className="h-2.5 w-2.5 text-white" strokeWidth={2.2} />
                </span>
              )}
              {toast.tone === "error" && (
                <AlertCircle className="h-3.5 w-3.5 text-red-300" strokeWidth={1.75} />
              )}
              {toast.tone === "default" && (
                <Info className="h-3.5 w-3.5 text-neutral-300" strokeWidth={1.75} />
              )}
              <span>{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
