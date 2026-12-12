"use client";

import { create } from "zustand";
import { useStore } from "../store";
import { getSupabase } from "../supabase/client";
import { checkActions, type RawAction } from "./actions";
import { coachBridge, type AiReply } from "./bridge";
import { coachSnapshot } from "./context";

/** "checking" → "on" (Gemini answers) or "off" (rule-based coach). */
export const useCoachAI = create<{ status: "checking" | "on" | "off"; error?: string }>()(() => ({
  status: "checking",
}));

async function headers(): Promise<Record<string, string>> {
  const sb = getSupabase();
  const session = sb ? (await sb.auth.getSession()).data.session : null;
  return {
    "Content-Type": "application/json",
    ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
  };
}

/** Asks Gemini to answer the latest message in a thread, with a fresh snapshot of the user. */
export async function askCoach(threadId: string): Promise<AiReply | null> {
  const s = useStore.getState();
  const now = new Date();
  const turns = s.messages
    .filter((m) => m.threadId === threadId && !m.pending && m.text.trim())
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-16)
    .map((m) => ({ role: m.role, text: m.text }));
  const r = await fetch("/api/coach", {
    method: "POST",
    headers: await headers(),
    body: JSON.stringify({ snapshot: coachSnapshot(s, now), turns }),
  });
  const j = (await r.json().catch(() => ({}))) as {
    reply?: string;
    planTitle?: string;
    actions?: RawAction[];
    error?: string;
  };
  if (!r.ok) {
    if (r.status === 401 || r.status === 501) useCoachAI.setState({ status: "off" });
    // quota / network: say so, then the rule-based coach answers
    useCoachAI.setState({ error: j.error ?? "Coach couldn't reach Gemini." });
    return null;
  }
  useCoachAI.setState({ error: undefined });
  const fresh = useStore.getState();
  const { actions, labels, dropped } = checkActions(j.actions, fresh, now);
  let text = (j.reply ?? "").trim() || "Done.";
  if (dropped.length) text += `\n\n(I skipped ${dropped.join(", ")}.)`;
  return {
    text,
    toolCalls: [{ label: "Gemini", kind: "ai" }],
    plan: actions.length
      ? { title: j.planTitle?.slice(0, 80), actions, labels, status: "pending" }
      : undefined,
  };
}

/** Turns the AI coach on when the server has a Gemini key and lets this user in. */
export async function initCoachAI() {
  // the Coach's built-in knowledge, loaded once after this account's data has arrived
  useStore.getState().ensureCoachDefaults();
  // and the starter plan in place of the demo content
  useStore.getState().applyStarterPlan();
  try {
    const r = await fetch("/api/coach", { headers: await headers() });
    const j = (await r.json()) as { ai?: boolean };
    if (j.ai) {
      coachBridge.ask = askCoach;
      useCoachAI.setState({ status: "on", error: undefined });
      return;
    }
  } catch {
    // offline: keep the rule-based coach
  }
  coachBridge.ask = undefined;
  useCoachAI.setState({ status: "off" });
}

export function resetCoachAI() {
  coachBridge.ask = undefined;
  useCoachAI.setState({ status: "off", error: undefined });
}
