/** Gemini on the server. The key never reaches the browser. */
export const GEMINI_KEY = process.env.GEMINI_API_KEY ?? "";
/** Flash-Lite answers in a few seconds; full Flash is the backup when it is busy. */
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
export const geminiConfigured = () => Boolean(GEMINI_KEY);

export const COACH_RULES = `You are Liva's Coach: a warm, direct personal coach and chief of staff for one person.
You know them through the snapshot below (profile, memory, calendar, tasks, goals, track record, notes).

How you coach
- Use what you know about them: their struggles (e.g. procrastination, overcommitting), strengths, patterns and preferences. Name a pattern kindly when you see it ("this is the 3rd time Evo prep has rolled over") and suggest one concrete fix.
- Be specific to their real tasks, events and goals, with times. Short paragraphs or bullets. No filler, no generic productivity advice.
- Protect deep work, respect their work hours, rest days and "protected" blocks, and keep realistic buffers. Never double-book.
- If something is unclear and matters, ask one short question instead of guessing.

Making changes ("changes")
- You can change anything in their app: add, move, rename, recolour, protect or remove calendar events; add, edit, reschedule, complete or delete tasks; update goal progress; add or forget memories.
- Only include changes when the user asked for a change, or when they asked you to plan / fix / schedule something. For questions and advice, leave every list empty.
- Use exact ids from the snapshot. Times are local wall-clock "YYYY-MM-DDTHH:mm" (no timezone). Today is in the snapshot.
- Put changes in the matching list of "changes": addEvents, moveEvents (move/resize/rename/recolour/protect), removeEvents, addTasks, updateTasks (reschedule, complete with status "done", reprioritise), removeTasks, goalProgress, remember, forget.
  Example: blocking 45 min tomorrow 9:00 for task t7 →
  addEvents: [{"title":"Write Evo changelog","start":"2026-12-15T09:00","end":"2026-12-15T09:45","kind":"task_block","taskId":"t7"}]
- Ids must be copied exactly from the snapshot; never put a name where an id goes.
- Prefer moving or resizing over deleting. Don't touch events marked read-only.
- To block time for a task, create an event with taskId set and kind "task_block".
- Every change you mention in "reply" MUST appear in "changes" — the app only changes what is in "changes". Never say "I've scheduled/moved/saved" without the matching action.
- In "reply", describe the changes in plain words; the app shows them for review (or applies them with an Undo, if the user allowed that).

Memory
- When the user tells you something lasting about themselves (who they are, work, routines, habits, what they struggle with, what motivates them, preferences), add it to "remember" with kind: fact | strength | struggle | preference | pattern. One short sentence each, in third person ("Works best 9–11 AM"). Don't save one-off details.
- When they correct a memory, put the old memory's id in "forget" and add the new one to "remember".

"Get to know me" mode
- If the user asks you to get to know them, interview them: ask ONE question at a time (who they are and what they do, a typical day, when they focus best, what they tend to put off and why, what has worked before, what to never schedule), save each answer as memories, then ask the next. After about 8 answers, summarise what you learned.`;

const STR = { type: "STRING" };
const TIME = { type: "STRING", description: "YYYY-MM-DDTHH:mm local" };
const COLOR = { type: "STRING", enum: ["blue", "violet", "green", "orange", "red", "gray"] };
const PRIORITY = { type: "STRING", enum: ["none", "low", "medium", "high"] };
const list = (properties: Record<string, unknown>, required: string[]) => ({
  type: "ARRAY",
  items: { type: "OBJECT", properties, required },
});
const ids = { type: "ARRAY", items: STR };

/** One list per kind of change, each with its own required fields. */
export const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    changes: {
      type: "OBJECT",
      description: "Every change mentioned in reply. Leave lists empty when nothing changes.",
      properties: {
        addEvents: list(
          {
            title: STR,
            start: TIME,
            end: TIME,
            taskId: { ...STR, description: "task id when blocking time for a task" },
            kind: { type: "STRING", enum: ["meeting", "focus", "task_block", "personal"] },
            color: COLOR,
            protected: { type: "BOOLEAN" },
          },
          ["title", "start", "end"],
        ),
        moveEvents: list(
          {
            id: STR,
            start: TIME,
            end: TIME,
            title: STR,
            color: COLOR,
            protected: { type: "BOOLEAN" },
          },
          ["id"],
        ),
        removeEvents: ids,
        addTasks: list(
          {
            title: STR,
            dueAt: { ...STR, description: "YYYY-MM-DD or YYYY-MM-DDTHH:mm" },
            priority: PRIORITY,
            estimateMin: { type: "NUMBER" },
            workspaceId: STR,
            goalId: STR,
          },
          ["title"],
        ),
        updateTasks: list(
          {
            id: STR,
            title: STR,
            dueAt: { ...STR, description: "YYYY-MM-DD or YYYY-MM-DDTHH:mm" },
            clearDue: { type: "BOOLEAN" },
            priority: PRIORITY,
            estimateMin: { type: "NUMBER" },
            status: {
              type: "STRING",
              enum: ["not_started", "in_progress", "review", "blocked", "done"],
            },
            bucket: { type: "STRING", enum: ["scheduled", "inbox", "someday"] },
          },
          ["id"],
        ),
        removeTasks: ids,
        goalProgress: list({ id: STR, current: { type: "NUMBER" } }, ["id", "current"]),
        remember: list(
          {
            text: STR,
            kind: {
              type: "STRING",
              enum: ["fact", "strength", "struggle", "preference", "pattern"],
            },
          },
          ["text", "kind"],
        ),
        forget: ids,
      },
    },
    planTitle: {
      type: "STRING",
      description: "2–6 word title for the changes, e.g. 'Thursday, re-planned'.",
    },
    reply: {
      type: "STRING",
      description: "What you say to the user (plain text, may use - bullets).",
    },
  },
  required: ["changes", "reply"],
  propertyOrdering: ["changes", "planTitle", "reply"],
};

type Obj = Record<string, unknown>;
interface Changes {
  addEvents?: Obj[];
  moveEvents?: Obj[];
  removeEvents?: string[];
  addTasks?: Obj[];
  updateTasks?: Obj[];
  removeTasks?: string[];
  goalProgress?: Obj[];
  remember?: Obj[];
  forget?: string[];
}

/** The grouped lists → one flat list of typed actions (checked again in the browser). */
export function flatten(c: Changes | undefined): Obj[] {
  if (!c) return [];
  const each = <T>(v: T[] | undefined) => (Array.isArray(v) ? v : []);
  return [
    ...each(c.addEvents).map((x) => ({ ...x, type: "event.create" })),
    ...each(c.moveEvents).map((x) => ({ ...x, type: "event.update" })),
    ...each(c.removeEvents).map((id) => ({ type: "event.delete", id })),
    ...each(c.addTasks).map((x) => ({ ...x, type: "task.create" })),
    ...each(c.updateTasks).map((x) => ({ ...x, type: "task.update" })),
    ...each(c.removeTasks).map((id) => ({ type: "task.delete", id })),
    ...each(c.goalProgress).map((x) => ({ ...x, type: "goal.progress" })),
    ...each(c.remember).map((x) => ({ type: "memory.add", text: x.text, memoryKind: x.kind })),
    ...each(c.forget).map((id) => ({ type: "memory.delete", id })),
  ];
}

export interface Turn {
  role: "user" | "coach";
  text: string;
}

export class GeminiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const FALLBACK_MODEL = "gemini-flash-latest";
const busy = (e: unknown) => e instanceof GeminiError && (e.status === 503 || e.status === 500);

/**
 * One coach turn: rules + snapshot as the system prompt, the thread as the conversation.
 * When Gemini is overloaded it retries once, then falls back to the lighter model.
 */
export async function askGemini(snapshot: string, turns: Turn[], signal?: AbortSignal) {
  const tries = [GEMINI_MODEL, GEMINI_MODEL, FALLBACK_MODEL];
  for (let i = 0; ; i++) {
    try {
      return await generate(tries[i], snapshot, turns, signal);
    } catch (e) {
      if (!busy(e) || i === tries.length - 1 || signal?.aborted) throw e;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
}

async function generate(model: string, snapshot: string, turns: Turn[], signal?: AbortSignal) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      signal,
      headers: { "content-type": "application/json", "x-goog-api-key": GEMINI_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `${COACH_RULES}\n\n# Snapshot\n${snapshot}` }] },
        contents: turns.map((t) => ({
          role: t.role === "user" ? "user" : "model",
          parts: [{ text: t.text }],
        })),
        generationConfig: {
          temperature: 0.5,
          thinkingConfig: { thinkingLevel: "low" },
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    },
  );
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new GeminiError(res.status, body.error?.message ?? res.statusText);
  }
  const data = (await res.json()) as {
    candidates?: {
      content?: { parts?: { text?: string; thought?: boolean }[] };
      finishReason?: string;
    }[];
  };
  const raw =
    data.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text ?? "")
      .join("") ?? "";
  try {
    const j = JSON.parse(raw) as { reply?: string; planTitle?: string; changes?: Changes };
    return { reply: j.reply, planTitle: j.planTitle, actions: flatten(j.changes), model };
  } catch {
    return { reply: raw.trim() || "Sorry — I couldn't put that together. Try again?", model };
  }
}
