"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from "./firebase";
import { DEFAULT_TAGS } from "./utils";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  configured: boolean;
  signUp: (input: {
    email: string;
    password: string;
    name: string;
    avatarSeed: string;
  }) => Promise<void>;
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyAuthError(err: unknown): Error {
  const code = (err as { code?: string })?.code ?? "";
  const map: Record<string, string> = {
    "auth/email-already-in-use": "An account with this email already exists. Try signing in instead.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/weak-password": "Password should be at least 6 characters.",
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/user-not-found": "No account found with that email.",
    "auth/wrong-password": "Incorrect email or password.",
    "auth/popup-closed-by-user": "Sign-in window was closed before completing.",
    "auth/unauthorized-domain": "This domain isn't authorized in Firebase Auth settings yet.",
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
    async (u: User, fallbackName?: string, fallbackSeed?: string) => {
      const db = getFirebaseDb();
      if (!db) return;
      const ref = doc(db, "users", u.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          name: fallbackName?.trim() || u.displayName || u.email?.split("@")[0] || "Friend",
          email: u.email ?? "",
          avatarSeed: fallbackSeed?.trim() || fallbackName?.trim() || u.displayName || "Soren",
          customTags: [...DEFAULT_TAGS],
          installBannerDismissed: false,
          seeded: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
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
    }: {
      email: string;
      password: string;
      name: string;
      avatarSeed: string;
    }) => {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Firebase is not configured yet.");
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        await ensureUserProfileDoc(cred.user, name, avatarSeed);
      } catch (err) {
        throw friendlyAuthError(err);
      }
    },
    [ensureUserProfileDoc]
  );

  const signIn = useCallback(async ({ email, password }: { email: string; password: string }) => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase is not configured yet.");
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await ensureUserProfileDoc(cred.user);
    } catch (err) {
      throw friendlyAuthError(err);
    }
  }, [ensureUserProfileDoc]);

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error("Firebase is not configured yet.");
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      await ensureUserProfileDoc(cred.user);
    } catch (err) {
      throw friendlyAuthError(err);
    }
  }, [ensureUserProfileDoc]);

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
      logout,
    }),
    [user, loading, signUp, signIn, signInWithGoogle, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
