"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { SpringButton } from "@/components/ui/SpringButton";
import { useAuth } from "@/lib/useAuth";
import { AVATAR_SEEDS, cn, getBirthdayInfo, getDiceBearUrl } from "@/lib/utils";

type AuthMode = "signup" | "signin";

export default function AuthPage() {
  const router = useRouter();
  const { user, loading, configured, signUp, signIn, signInWithGoogle, resetPassword } =
    useAuth();

  const [mode, setMode] = useState<AuthMode>("signup");
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [avatarSeed, setAvatarSeed] = useState<string>("Soren");
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const birthdayInfo = getBirthdayInfo(birthDate);

  // Wait until submit completes so signUp finishes saving profile before redirecting
  useEffect(() => {
    if (!loading && user && !submitting) {
      router.replace("/app");
    }
  }, [user, loading, submitting, router]);

  const cycleSeed = () => {
    const idx = AVATAR_SEEDS.indexOf(avatarSeed as (typeof AVATAR_SEEDS)[number]);
    setAvatarSeed(AVATAR_SEEDS[(idx + 1) % AVATAR_SEEDS.length]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (mode === "signup" && !name.trim()) {
      setError("Please enter your first name.");
      return;
    }
    if (password.length < 6) {
      setError("Password should be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signup") {
        await signUp({
          email: cleanEmail,
          password,
          name: name.trim(),
          avatarSeed,
          birthDate: birthDate || undefined,
        });
      } else {
        await signIn({ email: cleanEmail, password });
      }
      router.replace("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setNotice(null);
    if (!email.trim()) {
      setError("Enter your email address above first, then tap Forgot password.");
      return;
    }
    setResetting(true);
    try {
      await resetPassword(email.trim());
      setNotice(
        `Password reset link sent to ${email.trim()}. Check your inbox (and spam folder).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setResetting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      router.replace("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="k27-dot-grid flex min-h-dvh flex-col bg-[#FAFAFA] px-4 py-8">
      <div className="mx-auto flex w-full max-w-[420px] items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white px-3 py-1.5 text-[12.5px] font-medium text-neutral-600 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:border-neutral-300 hover:text-[#111111]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
          Home
        </Link>
        <BrandMark size={26} />
      </div>

      <main className="mx-auto flex w-full max-w-[420px] flex-1 items-center py-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 360, damping: 32 }}
          className="k27-card w-full rounded-[28px] p-6 sm:p-7"
        >
          <div className="text-center">
            <h1 className="text-[23px] font-semibold tracking-[-0.03em] text-[#111111]">
              {mode === "signup" ? "Start your keep27" : "Welcome back"}
            </h1>
            <p className="mt-1 text-[13.5px] text-neutral-500">
              {mode === "signup"
                ? "Create a private space to keep your wins, voice notes, and recaps."
                : "Sign in to pick up right where you left off."}
            </p>
          </div>

          {/* Segmented mode switcher */}
          <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl border border-neutral-200/80 bg-neutral-100/80 p-1">
            {(
              [
                { id: "signup", label: "Create account" },
                { id: "signin", label: "Sign in" },
              ] as const
            ).map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMode(item.id);
                    setError(null);
                    setNotice(null);
                  }}
                  style={
                    active
                      ? { backgroundColor: "#FFFFFF", color: "#111111" }
                      : undefined
                  }
                  className={cn(
                    "relative cursor-pointer rounded-xl py-2 text-[13px] font-medium transition-colors",
                    active
                      ? "border border-neutral-200/70 bg-white text-[#111111] shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
                      : "border border-transparent text-neutral-500 hover:text-neutral-800"
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {!configured && (
            <div className="mt-4 rounded-2xl border border-amber-200/80 bg-amber-50/80 p-3.5 text-[12.5px] leading-relaxed text-amber-900">
              <p className="font-medium">Firebase credentials pending</p>
              <p className="mt-0.5 text-amber-800/90">
                Add <code className="font-mono text-[11.5px]">NEXT_PUBLIC_FIREBASE_*</code> env
                variables to enable cloud signup, or continue directly in local offline mode.
              </p>
              <Link href="/app" className="mt-2 inline-block">
                <SpringButton variant="secondary" size="xs">
                  Continue locally
                  <ArrowRight className="h-3 w-3" strokeWidth={1.7} />
                </SpringButton>
              </Link>
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200/80 bg-red-50/70 p-3 text-[12.5px] leading-relaxed text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3 text-[12.5px] leading-relaxed text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.7} />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
            {mode === "signup" && (
              <>
                {/* Avatar picker row */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200/70 bg-[#FAFAFA] p-2.5">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 overflow-hidden rounded-xl border border-neutral-200/80 bg-[#F4F4F5]">
                      <img
                        src={getDiceBearUrl(avatarSeed)}
                        alt="Avatar preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div>
                      <p className="text-[12.5px] font-medium text-[#111111]">
                        Your avatar
                      </p>
                      <p className="text-[11px] text-neutral-400">Seed: {avatarSeed}</p>
                    </div>
                  </div>
                  <SpringButton variant="secondary" size="xs" onClick={cycleSeed}>
                    <RefreshCw className="h-3 w-3" strokeWidth={1.6} />
                    Shuffle
                  </SpringButton>
                </div>

                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1.5 block text-[12px] font-medium text-neutral-500"
                  >
                    First name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="h-10.5 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[14px] text-[#111111] placeholder:text-neutral-400 transition-colors focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>

                <CustomDatePicker
                  mode="birthday"
                  value={birthDate}
                  onChange={setBirthDate}
                  label={
                    <span>
                      Birthday <span className="text-neutral-400">(optional)</span>
                    </span>
                  }
                  rightSlot={
                    birthdayInfo.valid && birthdayInfo.age !== undefined ? (
                      <span className="text-[11.5px] font-medium tabular-nums text-neutral-600">
                        Age {birthdayInfo.age}
                      </span>
                    ) : undefined
                  }
                />
              </>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-[12px] font-medium text-neutral-500"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10.5 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] px-3.5 text-[14px] text-[#111111] placeholder:text-neutral-400 transition-colors focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="auth-password"
                  className="block text-[12px] font-medium text-neutral-500"
                >
                  Password
                </label>
                {mode === "signin" && (
                  <button
                    type="button"
                    disabled={resetting || !configured}
                    onClick={() => void handleForgotPassword()}
                    className="cursor-pointer text-[11.5px] font-medium text-neutral-500 transition-colors hover:text-[#111111] disabled:opacity-45"
                  >
                    {resetting ? "Sending link..." : "Forgot password?"}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="h-10.5 w-full rounded-xl border border-neutral-200/80 bg-[#FAFAFA] pr-10 pl-3.5 text-[14px] text-[#111111] placeholder:text-neutral-400 transition-colors focus:border-[#111111] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.6} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.6} />
                  )}
                </button>
              </div>
            </div>

            <SpringButton
              type="submit"
              size="lg"
              disabled={submitting || !configured}
              statusKey={submitting ? "busy" : mode}
              className="mt-1 w-full"
            >
              {submitting
                ? mode === "signup"
                  ? "Creating account..."
                  : "Signing in..."
                : mode === "signup"
                ? "Create account"
                : "Sign in"}
              {!submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.7} />}
            </SpringButton>
          </form>

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-neutral-200/80" />
            <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
              or
            </span>
            <span className="h-px flex-1 bg-neutral-200/80" />
          </div>

          <SpringButton
            variant="secondary"
            size="md"
            disabled={submitting || !configured}
            onClick={handleGoogle}
            className="w-full"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path
                fill="#111111"
                d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
              />
            </svg>
            Continue with Google
          </SpringButton>

          <p className="mt-4 text-center text-[11.5px] leading-relaxed text-neutral-400">
            Private by default. By continuing, you agree to our{" "}
            <Link
              href="/terms"
              className="text-neutral-600 underline underline-offset-2 hover:text-[#111111]"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="text-neutral-600 underline underline-offset-2 hover:text-[#111111]"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </motion.div>
      </main>
    </div>
  );
}
