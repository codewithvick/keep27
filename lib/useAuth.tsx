"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from "./firebase";
import { DEFAULT_TAGS, extractDisplayName } from "./utils";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  configured: boolean;
  signUp: (input: {
    email: string;
    password: string;
    name: string;
    avatarSeed: string;
    birthDate?: string;
  }) => Promise<void>;
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyAuthError(err: unknown): Error {
  const code = (err as { code?: string })?.code ?? "";
  const map: Record<string, string> = {
    "auth/email-already-in-use":
      "An account with this email already exists. Switch to Sign in or tap Continue with Google.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/weak-password": "Password should be at least 6 characters.",
    "auth/missing-password": "Please enter your password.",
    "auth/invalid-credential":
      "Incorrect email or password. If you signed up with Google before, tap Continue with Google or reset your password.",
    "auth/user-not-found": "No account found with that email.",
    "auth/wrong-password":
      "Incorrect password. Try again or tap Forgot password.",
    "auth/operation-not-allowed":
      "Email & password sign-in is currently disabled in Firebase Auth settings.",
    "auth/popup-closed-by-user": "Sign-in window was closed before completing.",
    "auth/unauthorized-domain": "This domain isn't authorized in Firebase Auth settings yet.",
    "auth/network-request-failed": "Network error — please check your connection and try again.",
    "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
  };
  const msg = map[code] || (err instanceof Error ? err.message : "Authentication failed.");
  return new Error(msg);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const ensureUserProfileDoc = useCallback(
    async (u: User, options?: { name?: string; avatarSeed?: string; birthDate?: string }) => {
      const db = getFirebaseDb();
      if (!db) return;
      try {
        const ref = doc(db, "users", u.uid);
        const snap = await getDoc(ref);
        const resolvedName =
          (options?.name?.trim() || extractDisplayName(u.displayName, u.email)).slice(0, 80) ||
          "Friend";
        const resolvedSeed =
          (options?.avatarSeed?.trim() || resolvedName || "Soren").slice(0, 80) || "Soren";

        if (!snap.exists()) {
          await setDoc(ref, {
            name: resolvedName,
            email: u.email ?? "",
            avatarSeed: resolvedSeed,
            ...(options?.birthDate ? { birthDate: options.birthDate } : {}),
            reminderEnabled: false,
            reminderTime: "20:30",
            onboardingCompleted: false,
            plan: "free",
            customTags: [...DEFAULT_TAGS],
            installBannerDismissed: false,
            seeded: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          // Ensure newly provided name/avatar/birthDate or real Google displayName is saved cleanly
          const existing = snap.data();
          const existingName = typeof existing?.name === "string" ? existing.name.trim() : "";
          const patch: Record<string, unknown> = {};
          if (
            options?.name?.trim() &&
            (!existingName || existingName === "Alex" || existingName === "Friend")
          ) {
            patch.name = resolvedName;
          } else if (
            u.displayName &&
            (!existingName || existingName === "Alex" || existingName === "Friend")
          ) {
            patch.name = extractDisplayName(u.displayName, u.email);
          }
          if (options?.birthDate && !existing?.birthDate) {
            patch.birthDate = options.birthDate;
          }
          if (Object.keys(patch).length > 0) {
            patch.updatedAt = new Date().toISOString();
            await setDoc(ref, patch, { merge: true });
          }
        }
      } catch (err) {
        // Don't leave a newly authenticated user trapped on /auth if Firestore write is momentarily offline
        console.error("[keep27 auth] profile sync warning:", err);
      }
    },
    []
  );

  const signUp = useCallback(
    async ({
      email,
      password,
      name,
      avatarSeed,
      birthDate,
    }: {
      email: string;
      password: string;
      name: string;
      avatarSeed: string;
      birthDate?: string;
    }) => {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Firebase is not configured yet.");
      const cleanEmail = email.trim();
      if (!cleanEmail) throw new Error("Please enter your email address.");
      if (password.length < 6) throw new Error("Password should be at least 6 characters.");

      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
        }
        await ensureUserProfileDoc(cred.user, { name, avatarSeed, birthDate });
      } catch (err) {
        throw friendlyAuthError(err);
      }
    },
    [ensureUserProfileDoc]
  );

  const signIn = useCallback(
    async ({ email, password }: { email: string; password: string }) => {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Firebase is not configured yet.");
      const cleanEmail = email.trim();
      if (!cleanEmail) throw new Error("Please enter your email address.");
      if (!password) throw new Error("Please enter your password.");

      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        await ensureUserProfileDoc(cred.user);
      } catch (err) {
        throw friendlyAuthError(err);
      }
    },
    [ensureUserProfileDoc]
  );

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase is not configured yet.");
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      await ensureUserProfileDoc(cred.user, {
        name: extractDisplayName(cred.user.displayName, cred.user.email),
        avatarSeed: extractDisplayName(cred.user.displayName, cred.user.email),
      });
    } catch (err) {
      throw friendlyAuthError(err);
    }
  }, [ensureUserProfileDoc]);

  const resetPassword = useCallback(async (email: string) => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase is not configured yet.");
    const cleanEmail = email.trim();
    if (!cleanEmail) throw new Error("Enter your email address first so we can send a reset link.");
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (err) {
      throw friendlyAuthError(err);
    }
  }, []);

  const logout = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await signOut(auth);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      configured: isFirebaseConfigured,
      signUp,
      signIn,
      signInWithGoogle,
      resetPassword,
      logout,
    }),
    [user, loading, signUp, signIn, signInWithGoogle, resetPassword, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
