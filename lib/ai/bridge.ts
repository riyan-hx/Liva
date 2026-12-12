import type { CoachReply } from "../coach";
import type { CoachPlan } from "../types";

export type AiReply = CoachReply & { plan?: CoachPlan };

/**
 * The store's hook into the AI coach. Unset (rule-based coach) until the client confirms Gemini
 * is available; `ask` answers the latest user message in a thread, or null to fall back.
 */
export const coachBridge: { ask?: (threadId: string) => Promise<AiReply | null> } = {};
