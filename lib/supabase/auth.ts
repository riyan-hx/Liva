"use client";

import { create } from "zustand";
import { getSupabase, supabaseConfigured } from "./client";

/**
 * "unknown" until the first session check finishes. "local" means Supabase isn't configured,
 * so the app runs from browser storage only (dev / tests).
 */
export type AuthStatus = "unknown" | "local" | "signed-out" | "signed-in";

interface AuthState {
  status: AuthStatus;
  email?: string;
  set: (status: AuthStatus, email?: string) => void;
}

export const useAuth = create<AuthState>()((set) => ({
  status: supabaseConfigured ? "unknown" : "local",
  set: (status, email) => set({ status, email }),
}));

/** Sends a one-time sign-in link. Returns an error message, or null on success. */
export async function sendMagicLink(email: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "Cloud sign-in isn't configured for this build.";
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/onboarding/signin` },
  });
  if (!error) return null;
  if (/rate limit/i.test(error.message))
    return "Too many emails sent. Wait a few minutes and try again.";
  return error.message;
}

/**
 * Signs in with the code from the sign-in email. This is how the iPhone home-screen app
 * signs in: it can't receive the link (links open in Safari, which keeps a separate login).
 * Returns an error message, or null on success.
 */
export async function verifyEmailCode(email: string, code: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "Cloud sign-in isn't configured for this build.";
  const { error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
  if (!error) return null;
  if (/expired|invalid/i.test(error.message))
    return "That code is wrong or has expired. Check the latest email, or send a new one.";
  return error.message;
}
