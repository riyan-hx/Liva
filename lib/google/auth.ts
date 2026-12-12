"use client";

import { create } from "zustand";
import { useStore } from "../store";
import { getSupabase } from "../supabase/client";
import { GOOGLE_CLIENT_ID, GOOGLE_SCOPES, googleConfigured, OAUTH_RETURN_PATH } from "./config";
import { startGoogleSync, stopGoogleSync } from "./sync";

export type GoogleStatus = "off" | "checking" | "connected" | "expired";

interface GoogleState {
  status: GoogleStatus;
  email?: string;
  lastSyncAt?: number;
  syncing: boolean;
  error?: string;
}

export const useGoogle = create<GoogleState>()(() => ({ status: "off", syncing: false }));

const STATE_KEY = "liva-google-oauth";
let token: { value: string; exp: number } | null = null;
let inflight: Promise<string> | null = null;

export class NotConnected extends Error {}

async function call(path: string, body: unknown = {}) {
  const sb = getSupabase();
  const session = sb ? (await sb.auth.getSession()).data.session : null;
  if (!session) throw new NotConnected("Sign in to Liva first.");
  const r = await fetch(path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: r.ok, status: r.status, j };
}

/** A valid Google access token, refreshed through the Liva server when needed. */
export function getAccessToken(): Promise<string> {
  if (token && token.exp - 60_000 > Date.now()) return Promise.resolve(token.value);
  inflight ??= (async () => {
    const { ok, status, j } = await call("/api/google/token");
    if (!ok) {
      if (status === 404 || status === 501) {
        useGoogle.setState({ status: "off", email: undefined });
        throw new NotConnected("Google Calendar isn't connected.");
      }
      if (status === 410) {
        markExpired(j.email as string | undefined);
        throw new NotConnected("Google Calendar needs reconnecting.");
      }
      throw new Error((j.error as string) ?? "Couldn't reach Google.");
    }
    token = { value: j.accessToken as string, exp: j.expiresAt as number };
    useGoogle.setState({ email: j.email as string });
    return token.value;
  })().finally(() => (inflight = null));
  return inflight;
}

export const invalidateToken = () => void (token = null);

function markExpired(email?: string) {
  stopGoogleSync();
  token = null;
  useGoogle.setState({ status: "expired", email });
}

/** On app start (signed in): pick the existing connection back up, if there is one. */
export async function initGoogle() {
  if (!googleConfigured || location.pathname === OAUTH_RETURN_PATH) return;
  const st = useGoogle.getState().status;
  if (st === "checking" || st === "connected") return; // already running in this tab
  useGoogle.setState({ status: "checking" });
  try {
    await getAccessToken();
    useGoogle.setState({ status: "connected" });
    useStore.getState().setCalendarConnected(true);
    startGoogleSync();
  } catch {
    if (useGoogle.getState().status === "checking") useGoogle.setState({ status: "off" });
    // nothing real is connected: don't pretend
    if (useGoogle.getState().status === "off") useStore.getState().setCalendarConnected(false);
  }
}

/** Sends the whole tab to Google's permission screen; it comes back to /oauth/google. */
export function beginGoogleConnect(returnTo: string) {
  const state = crypto.randomUUID();
  sessionStorage.setItem(STATE_KEY, JSON.stringify({ state, returnTo }));
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: location.origin + OAUTH_RETURN_PATH,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();
  location.assign(u.toString());
}

/** Seed events from the demo week — removed once your real calendar is in. */
const isDemoEvent = (id: string) => /^e\d+$/.test(id);

/** Called by /oauth/google with Google's answer. Returns where to go next. */
export async function finishGoogleConnect(params: URLSearchParams): Promise<string> {
  const saved = JSON.parse(sessionStorage.getItem(STATE_KEY) ?? "null") as {
    state: string;
    returnTo: string;
  } | null;
  sessionStorage.removeItem(STATE_KEY);
  if (params.get("error"))
    throw new Error(
      params.get("error") === "access_denied"
        ? "You cancelled Google's permission screen, so nothing was connected."
        : `Google said: ${params.get("error")}`,
    );
  const code = params.get("code");
  if (!code || !saved || saved.state !== params.get("state"))
    throw new Error("That sign-in link didn't match this tab. Start the connection again.");

  const { ok, j } = await call("/api/google/connect", {
    code,
    redirectUri: location.origin + OAUTH_RETURN_PATH,
  });
  if (!ok) throw new Error((j.error as string) ?? "Couldn't connect Google Calendar.");

  token = { value: j.accessToken as string, exp: j.expiresAt as number };
  useGoogle.setState({ status: "connected", email: j.email as string, error: undefined });
  const s = useStore.getState();
  s.setCalendarConnected(true);
  useStore.setState({ events: s.events.filter((e) => !isDemoEvent(e.id)) });
  startGoogleSync();
  return saved.returnTo || "/today";
}

export async function disconnectGoogle() {
  stopGoogleSync();
  await call("/api/google/disconnect").catch(() => {});
  token = null;
  useGoogle.setState({ status: "off", email: undefined, lastSyncAt: undefined });
  const s = useStore.getState();
  s.setCalendarConnected(false);
  // Google's events leave Liva; they stay in Google Calendar
  useStore.setState({ events: s.events.filter((e) => !e.google) });
}

/** Sign-out: forget the token in this tab (the server-side link stays for next sign-in). */
export function resetGoogle() {
  stopGoogleSync();
  token = null;
  useGoogle.setState({ status: "off", email: undefined, lastSyncAt: undefined });
}
