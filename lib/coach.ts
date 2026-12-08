import { addDays, addMinutes, startOfDay } from "date-fns";
import { detectDrift, goalStatus } from "./goals";
import { at, dt, fmtTime, format, iso, isSameDay, minutesBetween } from "./dates";
import { findSlots } from "./slots";
import type {
  CalendarEvent,
  CoachMessage,
  Goal,
  Memory,
  Note,
  Proposal,
  ProposalChange,
  Season,
  Task,
  UserSettings,
} from "./types";

export interface CoachContext {
  now: Date;
  events: CalendarEvent[];
  tasks: Task[];
  goals: Goal[];
  season: Season;
  notes: Note[];
  memories: Memory[];
  settings: UserSettings;
}

export type CoachReply = Pick<CoachMessage, "text" | "toolCalls" | "proposal">;

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function dayFromText(text: string, now: Date): Date | null {
  const t = text.toLowerCase();
  if (/\btoday\b/.test(t)) return startOfDay(now);
  if (/\btomorrow\b|\btmr\b/.test(t)) return addDays(startOfDay(now), 1);
  for (let i = 0; i < 7; i++) {
    if (new RegExp(`\\b${WEEKDAYS[i]}(day|sday|nesday|rsday|urday)?\\b`).test(t)) {
      const d = addDays(startOfDay(now), 0);
      const delta = (i - d.getDay() + 7) % 7;
      return addDays(d, delta);
    }
  }
  return null;
}

/** Pairs of overlapping timed events on a day, ignoring all-day items and suggestions. */
export function findClashes(events: CalendarEvent[], day: Date) {
  const timed = events
    .filter((e) => !e.allDay && !e.suggestedBy && isSameDay(dt(e.start), day))
    .sort((a, b) => dt(a.start).getTime() - dt(b.start).getTime());
  const clashes: [CalendarEvent, CalendarEvent][] = [];
  for (let i = 0; i < timed.length; i++)
    for (let j = i + 1; j < timed.length; j++)
      if (dt(timed[j].start) < dt(timed[i].end) && dt(timed[i].start) < dt(timed[j].end))
        clashes.push([timed[i], timed[j]]);
  return clashes;
}

const proposalOf = (
  title: string,
  changes: ProposalChange[],
  sideEffects?: string[],
): Proposal => ({
  id: uid(),
  title,
  changes,
  sideEffects,
  status: "pending",
});

function planDay(ctx: CoachContext, day: Date): CoachReply {
  const open = ctx.tasks
    .filter(
      (t) =>
        t.status !== "done" &&
        t.bucket === "scheduled" &&
        t.dueAt &&
        isSameDay(dt(t.dueAt), day) &&
        !t.timeBlockId,
    )
    .sort((a, b) => (a.priority === "high" ? -1 : 0) - (b.priority === "high" ? -1 : 0));
  const taken = [...ctx.events];
  const changes: ProposalChange[] = [];
  for (const t of open.slice(0, 4)) {
    const dur = t.estimateMin ?? 30;
    const slot = findSlots({
      events: taken,
      durationMin: dur,
      now: isSameDay(day, ctx.now) ? ctx.now : startOfDay(day),
      workStart: ctx.settings.workStart,
      shutdownTime: ctx.settings.shutdownTime,
      days: 1,
      bestHours: [9, 11],
    })[0];
    if (!slot) continue;
    const after: Partial<CalendarEvent> = {
      title: t.title,
      start: iso(slot.start),
      end: iso(slot.end),
      color: "blue",
      kind: "task_block",
      taskId: t.id,
    };
    changes.push({ op: "create", tag: "New", after });
    taken.push({
      ...(after as CalendarEvent),
      id: `tmp-${t.id}`,
      allDay: false,
      protected: false,
      focusMode: false,
    });
  }
  const toolCalls = [
    { label: "Checked calendar", kind: "calendar" },
    { label: `Read ${open.length} open tasks`, kind: "tasks" },
  ];
  if (!changes.length) {
    return {
      toolCalls,
      text: open.length
        ? "Your day is full — I couldn't find a free slot for the open tasks. I can push the smallest ones to tomorrow."
        : "Nothing is waiting to be scheduled for that day. Enjoy the space, or tell me what to fit in.",
    };
  }
  const hours =
    changes.reduce((m, c) => m + minutesBetween(dt(c.after.start!), dt(c.after.end!)), 0) / 60;
  return {
    toolCalls,
    text: `I found room for ${changes.length} task${changes.length > 1 ? "s" : ""} (${hours.toFixed(1)}h), keeping your meetings and protected focus blocks untouched. Review and apply when you're happy.`,
    proposal: proposalOf(`${format(day, "EEEE, MMM d")} · proposed`, changes),
  };
}

function fixClash(ctx: CoachContext, day: Date): CoachReply {
  const toolCalls = [
    { label: "Checked 2 calendars", kind: "calendar" },
    { label: "Goals", kind: "goals" },
  ];
  const clashes = findClashes(ctx.events, day);
  const label = format(day, "EEEE");
  if (!clashes.length) {
    return {
      toolCalls,
      text: `${label} has no clashes. Want me to protect more deep-work time instead?`,
    };
  }
  const changes: ProposalChange[] = [];
  const taken = [...ctx.events];
  const sideEffects: string[] = [];
  for (const [a, b] of clashes) {
    // move the non-protected, shorter, non-focus event
    const movable = [a, b].filter((e) => !e.protected && e.kind !== "focus");
    const mv = movable.sort(
      (x, y) => minutesBetween(dt(x.start), dt(x.end)) - minutesBetween(dt(y.start), dt(y.end)),
    )[0];
    if (!mv) continue;
    const dur = minutesBetween(dt(mv.start), dt(mv.end));
    const rest = taken.filter((e) => e.id !== mv.id);
    const slot =
      findSlots({
        events: rest,
        durationMin: dur,
        now: ctx.now,
        workStart: ctx.settings.workStart,
        shutdownTime: ctx.settings.shutdownTime,
        days: 7,
        bestHours: [9, 11],
      }).find((s) => !isSameDay(s.start, day)) ??
      findSlots({ events: rest, durationMin: dur, now: ctx.now, days: 7 })[0];
    if (!slot) continue;
    changes.push({
      op: "move",
      eventId: mv.id,
      tag: "Moved",
      before: { start: mv.start, end: mv.end },
      after: { title: mv.title, start: iso(slot.start), end: iso(slot.end), color: mv.color },
    });
    taken.splice(
      taken.findIndex((e) => e.id === mv.id),
      1,
      { ...mv, start: iso(slot.start), end: iso(slot.end) },
    );
    if (mv.kind === "meeting") sideEffects.push(`Emails attendees about “${mv.title}”`);
  }
  for (const f of ctx.events.filter(
    (e) => e.kind === "focus" && !e.allDay && isSameDay(dt(e.start), day),
  )) {
    changes.unshift({
      op: "protect",
      eventId: f.id,
      tag: "Protected",
      after: { title: f.title, start: f.start, end: f.end, color: f.color, protected: true },
    });
  }
  if (!changes.some((c) => c.op === "move")) {
    return {
      toolCalls,
      text: `${label} clashes, but both items are protected focus blocks, so I left them alone. Tell me which one can move.`,
    };
  }
  const moved = changes.filter((c) => c.op === "move");
  return {
    toolCalls,
    text: `Found ${clashes.length} clash${clashes.length > 1 ? "es" : ""} on ${label}. I moved ${moved.map((m) => `“${m.after.title}”`).join(" and ")} to the nearest free slot and kept your protected blocks exactly where they are.`,
    proposal: proposalOf(
      `${format(day, "EEEE, MMM d")} · proposed`,
      changes,
      sideEffects.length ? [...new Set(sideEffects)] : undefined,
    ),
  };
}

function slipping(ctx: CoachContext): CoachReply {
  const toolCalls = [
    { label: "Goals", kind: "goals" },
    { label: "Checked calendar", kind: "calendar" },
  ];
  const drifting = ctx.goals.filter((g) => goalStatus(g, ctx.season, ctx.now) !== "on_track");
  const stuck = ctx.tasks.filter((t) => t.status !== "done" && t.rolledCount >= 3);
  const drift = detectDrift(ctx.events, ctx.now);
  const lines: string[] = [];
  for (const g of drifting)
    lines.push(
      `• ${g.title} is behind its pace (${g.metric.current} of ${g.metric.target} ${g.metric.unit ?? ""}).`,
    );
  for (const d of drift) {
    const g = ctx.goals.find((x) => x.id === d.goalId);
    lines.push(
      `• ${g?.title ?? "A goal"}: ${d.count} ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.weekday]} ${d.band} blocks were missed.`,
    );
  }
  for (const t of stuck)
    lines.push(`• “${t.title}” has rolled ${t.rolledCount}×. Split it or drop it.`);
  if (!lines.length)
    return {
      toolCalls,
      text: "Nothing is slipping. Every goal is on pace and no task has rolled more than twice.",
    };
  return {
    toolCalls,
    text: `Here's what's slipping:\n${lines.join("\n")}\n\nThe pattern is afternoons: your best focus is 9–11 AM, so I'd move those blocks into mornings.`,
  };
}

function summarize(ctx: CoachContext): CoachReply {
  const weekAgo = addDays(ctx.now, -7);
  const done = ctx.tasks.filter((t) => t.completedAt && dt(t.completedAt) >= weekAgo);
  const focusMin = ctx.events
    .filter(
      (e) => e.kind === "focus" && !e.missed && dt(e.end) <= ctx.now && dt(e.start) >= weekAgo,
    )
    .reduce((m, e) => m + minutesBetween(dt(e.start), dt(e.end)), 0);
  const rolled = ctx.tasks.filter((t) => t.needsDecision && t.status !== "done").length;
  return {
    toolCalls: [
      { label: "Checked calendar", kind: "calendar" },
      { label: "Read tasks", kind: "tasks" },
    ],
    text: `This week: ${done.length} task${done.length === 1 ? "" : "s"} completed, ${(focusMin / 60).toFixed(1)}h of focus, ${rolled} waiting on a decision. ${rolled > 3 ? "Clear the decision list first; it's what's dragging the week." : "You're in good shape."}`,
  };
}

function draftMessage(ctx: CoachContext, text: string): CoachReply {
  const topic = /outreach|psycholog/i.test(text)
    ? "psycholog"
    : /client|invoice|proposal/i.test(text)
      ? "client"
      : "";
  const notes = topic
    ? ctx.notes.filter((n) =>
        (n.title + (n.summary ?? []).join(" ")).toLowerCase().includes(topic.slice(0, 6)),
      )
    : ctx.notes.slice(0, 2);
  const used = (notes.length ? notes : ctx.notes.slice(0, 2)).slice(0, 3);
  return {
    toolCalls: [{ label: `Read ${used.length} notes`, kind: "notes" }],
    text:
      `Here's a draft:\n\nHi — quick update from my side. ${used.map((n) => (n.summary ?? [n.title])[0]).join("; ")}. ` +
      `Happy to walk through it on a call this week; I'll send two times shortly.\n\n— ${ctx.settings.name.split(" ")[0]}\n\n(Saved as a draft. Nothing was sent.)`,
  };
}

/** Rule-based coach. Mutating outcomes are only ever returned as a Proposal (DEV-HANDOFF §6.5). */
export function coachReply(text: string, ctx: CoachContext): CoachReply {
  const t = text.toLowerCase();
  const day = dayFromText(t, ctx.now);
  if (/clash|conflict|overlap|fix/.test(t) && day) return fixClash(ctx, day);
  if (/clash|conflict|overlap/.test(t)) return fixClash(ctx, day ?? startOfDay(ctx.now));
  if (/plan (my )?(day|today|tomorrow)|plan .*\b(mon|tue|wed|thu|fri|sat|sun)/.test(t)) {
    return /plan .*(thu|fri|mon|tue|wed|sat|sun)/.test(t) &&
      day &&
      findClashes(ctx.events, day).length
      ? fixClash(ctx, day)
      : planDay(ctx, day ?? startOfDay(ctx.now));
  }
  if (/slipping|behind|drift/.test(t)) return slipping(ctx);
  if (/summar/.test(t)) return summarize(ctx);
  if (/draft|write|outreach|email|message/.test(t)) return draftMessage(ctx, text);
  return {
    toolCalls: [{ label: "Goals", kind: "goals" }],
    text: "I can plan a day, fix a clash, find what's slipping, summarise your week or draft a message. Try “Plan my day”.",
  };
}

export const quickSuggestions = [
  { label: "Plan my day", prompt: "Plan my day" },
  { label: "What's slipping?", prompt: "What's slipping?" },
  { label: "Summarize this week", prompt: "Summarize this week" },
  { label: "Draft outreach message", prompt: "Draft an outreach message from my notes" },
];

export { addMinutes, fmtTime };
