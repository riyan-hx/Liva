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

/** Signs in with email + password (set once in Settings → Account). Returns an error message, or null. */
export async function signInWithPassword(email: string, password: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "Cloud sign-in isn't configured for this build.";
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (!error) return null;
  if (/invalid login credentials/i.test(error.message))
    return "Wrong email or password. If you haven't set a password yet, sign in with the email link in Safari and set one in Settings → Account.";
  return error.message;
}

/** Sets or changes the signed-in user's password. Returns an error message, or null. */
export async function setPassword(password: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "Cloud sign-in isn't configured for this build.";
  const { error } = await sb.auth.updateUser({ password });
  if (!error) return null;
  if (/same/i.test(error.message)) return null; // unchanged is fine
  if (/reauth/i.test(error.message))
    return "For safety, sign out, sign in again with the email link, then set the password straight away.";
  return error.message;
}
