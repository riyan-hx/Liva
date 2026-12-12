import { addDays, differenceInCalendarDays, format, startOfDay, startOfWeek } from "date-fns";
import { groupName } from "../colors";
import { dt } from "../dates";
import { goalStatus } from "../goals";
import { doneAt, historyStats } from "../history";
import type {
  CalendarEvent,
  Channel,
  ContentPost,
  FocusSession,
  Streak,
  Goal,
  Memory,
  Milestone,
  Note,
  Season,
  Task,
  UserSettings,
  Workspace,
} from "../types";

/** Everything the Coach may know about the user, straight from the store. */
export interface CoachData {
  settings: UserSettings;
  workspaces: Workspace[];
  events: CalendarEvent[];
  tasks: Task[];
  goals: Goal[];
  milestones: Milestone[];
  season: Season;
  notes: Note[];
  memories: Memory[];
  focus?: FocusSession[];
  posts?: ContentPost[];
  channels?: Channel[];
  streak?: Streak;
}

/** Local wall-clock time, no offset: what the model reads and writes back. */
export const local = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm");
const day = (d: Date) => format(d, "EEE d MMM");
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * A compact plain-text picture of the user: who they are, their week, open work, goals,
 * history and notes. Sent with each Coach request; nothing is stored by the model.
 */
export function coachSnapshot(d: CoachData, now: Date): string {
  const s = d.settings;
  const wsName = (id?: string) => d.workspaces.find((w) => w.id === id)?.name ?? "";
  const out: string[] = [];

  out.push(
    "## About the user",
    `Name: ${s.name}${s.role ? ` · ${s.role}` : ""}`,
    `Now: ${format(now, "EEEE d MMMM yyyy, HH:mm")} (${s.timezone})`,
    `Work day: ${s.workStart}–${s.shutdownTime}; week starts ${s.weekStartsOn === 1 ? "Monday" : "Sunday"}`,
    `Workspaces (id=name): ${d.workspaces.map((w) => `${w.id}=${w.name}`).join(", ") || "none"}`,
  );
  if (s.about?.trim()) out.push(`In their own words: ${clip(s.about.trim(), 1500)}`);
  out.push(
    `Event colours: ${(["blue", "violet", "green", "orange", "red", "gray"] as const)
      .map((c) => `${c}=${groupName(c, s.eventGroups)}`)
      .join(", ")}`,
  );

  if (d.memories.length) {
    out.push("", "## What you know about them (memory id | kind | text)");
    for (const m of d.memories.slice(0, 60))
      out.push(`${m.id} | ${m.kind ?? "fact"} | ${clip(m.text, 200)}`);
  }

  // calendar: the past 7 days (or from the start of this week), plus the next 14 days
  const weekStart = startOfWeek(now, { weekStartsOn: s.weekStartsOn });
  const lastWeek = addDays(startOfDay(now), -7);
  const from = lastWeek < weekStart ? lastWeek : weekStart;
  const to = addDays(startOfDay(now), 15);
  const events = d.events
    .filter((e) => !e.suggestedBy && dt(e.end) >= from && dt(e.start) < to)
    .sort((a, b) => +dt(a.start) - +dt(b.start));
  out.push("", `## Calendar ${day(from)} – ${day(addDays(to, -1))} (id | time | title | details)`);
  if (!events.length) out.push("(empty)");
  let cur = "";
  for (const e of events.slice(0, 160)) {
    const st = dt(e.start);
    if (day(st) !== cur) out.push(`### ${(cur = day(st))}`);
    const time = e.allDay ? "all day" : `${format(st, "HH:mm")}-${format(dt(e.end), "HH:mm")}`;
    const tags = [
      e.kind,
      groupName(e.color, s.eventGroups),
      e.protected && "protected",
      e.google?.readOnly && "read-only",
      e.google && "Google",
      e.taskId && `task ${e.taskId}`,
      e.attendees?.length && `${e.attendees.length} people`,
    ].filter(Boolean);
    out.push(`${e.id} | ${time} | ${clip(e.title, 80)} | ${tags.join(", ")}`);
  }

  // open tasks
  const open = d.tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9"));
  out.push("", "## Open tasks (id | title | due | priority | estimate | workspace | notes)");
  if (!open.length) out.push("(none)");
  for (const t of open.slice(0, 80)) {
    const due = t.dueAt
      ? t.dueHasTime
        ? local(dt(t.dueAt)).replace("T", " ")
        : format(dt(t.dueAt), "yyyy-MM-dd")
      : t.bucket;
    const extra = [
      t.status !== "not_started" && t.status.replace("_", " "),
      t.rolledCount > 0 && `rolled over ${t.rolledCount}×`,
      t.needsDecision && "needs a decision",
      t.timeBlockId && "already blocked",
    ].filter(Boolean);
    out.push(
      `${t.id} | ${clip(t.title, 80)} | ${due} | ${t.priority} | ${t.estimateMin ?? 30}m | ${wsName(t.workspaceId)} | ${extra.join(", ")}`,
    );
  }
  if (open.length > 80) out.push(`…and ${open.length - 80} more`);

  // goals
  if (d.goals.length) {
    out.push("", `## Goals for "${d.season.name}" (ends ${format(dt(d.season.endDate), "d MMM")})`);
    for (const g of d.goals) {
      const ms = d.milestones.filter((m) => m.goalId === g.id);
      const next = ms.filter((m) => !m.done).sort((a, b) => a.order - b.order)[0];
      out.push(
        `- ${g.id} | ${g.title} (${wsName(g.workspaceId)}): ${g.metric.current}/${g.metric.target} ${g.metric.unit ?? g.metric.label}, ` +
          `${goalStatus(g, d.season, now).replace("_", " ")}, wants ${g.cadence.hoursPerWeek}h/week` +
          (ms.length ? `; milestones ${ms.filter((m) => m.done).length}/${ms.length}` : "") +
          (next ? `; next: ${next.title}` : ""),
      );
    }
  }

  // where things stand
  const overdue = open.filter((t) => t.dueAt && dt(t.dueAt) < startOfDay(now));
  const slipping = [...open]
    .sort((a, b) => b.rolledCount - a.rolledCount)
    .filter((t) => t.rolledCount > 0);
  const inbox = open.filter((t) => t.bucket === "inbox").length;
  const someday = open.filter((t) => t.bucket === "someday").length;
  out.push(
    "",
    "## Where things stand",
    `${open.length} open tasks · ${overdue.length} overdue · ${inbox} in Inbox · ${someday} someday`,
  );
  if (slipping.length)
    out.push(
      `Keeps getting pushed back: ${slipping
        .slice(0, 6)
        .map((t) => `${clip(t.title, 50)} (${t.rolledCount}×)`)
        .join("; ")}`,
    );
  const busyMin = (from: Date, to: Date) =>
    d.events
      .filter((e) => !e.allDay && !e.suggestedBy && dt(e.start) >= from && dt(e.start) < to)
      .reduce((n, e) => n + (+dt(e.end) - +dt(e.start)) / 60000, 0);
  out.push(
    `Scheduled time: this week ${Math.round(busyMin(weekStart, addDays(weekStart, 7)) / 60)}h, next week ${Math.round(
      busyMin(addDays(weekStart, 7), addDays(weekStart, 14)) / 60,
    )}h`,
  );

  // focus
  const focus = (d.focus ?? []).filter(
    (f) => f.endedAt && differenceInCalendarDays(now, dt(f.startedAt)) <= 14,
  );
  if (focus.length || d.streak?.days) {
    const mins = focus.reduce(
      (n, f) => n + Math.max(0, (+dt(f.endedAt!) - +dt(f.startedAt) - f.pausedMs) / 60000),
      0,
    );
    out.push(
      "",
      "## Focus",
      `Focus streak: ${d.streak?.days ?? 0} days. Last 14 days: ${focus.length} sessions, ${Math.round(mins / 60)}h total` +
        (focus.length
          ? ` (planned ${Math.round(focus.reduce((n, f) => n + f.plannedMin, 0) / 60)}h)`
          : ""),
    );
  }

  // content pipeline
  const posts = d.posts ?? [];
  if (posts.length) {
    const ch = (id: string) => d.channels?.find((c) => c.id === id);
    const by = (st: ContentPost["state"]) => posts.filter((p) => p.state === st);
    out.push(
      "",
      "## Content",
      `Channels: ${(d.channels ?? []).map((c) => `${c.network} ${c.handle}`).join(", ")}`,
      `Pipeline: ${by("idea").length} ideas, ${by("draft").length} drafts, ${by("scheduled").length} scheduled, ${by("published").length} published`,
    );
    const upcoming = by("scheduled")
      .filter((p) => p.scheduledAt && dt(p.scheduledAt) >= startOfDay(now))
      .sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!))
      .slice(0, 8);
    for (const p of upcoming)
      out.push(
        `- ${format(dt(p.scheduledAt!), "EEE d MMM HH:mm")} · ${ch(p.channelId)?.network ?? ""} · ${clip(p.title, 70)} (${p.format})`,
      );
    const drafts = by("draft").slice(0, 5);
    if (drafts.length)
      out.push(`Drafts waiting: ${drafts.map((p) => clip(p.title, 40)).join("; ")}`);
  }

  // history: what actually gets done
  const h = historyStats(d.tasks, now, 14);
  const recent = d.tasks
    .filter((t) => {
      const at = t.status === "done" && doneAt(t);
      return at && differenceInCalendarDays(now, at) <= 7;
    })
    .slice(0, 15);
  out.push(
    "",
    "## Track record",
    `Done today ${h.today}, this week ${h.week}, average ${h.avg7.toFixed(1)}/day over 7 days, days-in-a-row finishing something: ${h.streak}`,
  );
  if (recent.length)
    out.push(`Recently finished: ${recent.map((t) => clip(t.title, 50)).join("; ")}`);
  const month = d.tasks.filter((t) => {
    const at = t.status === "done" && doneAt(t);
    return at && differenceInCalendarDays(now, at) <= 30;
  });
  if (month.length) {
    const per = new Map<string, number>();
    for (const t of month) {
      const w = wsName(t.workspaceId) || "Other";
      per.set(w, (per.get(w) ?? 0) + 1);
    }
    out.push(
      `Done in the last 30 days: ${month.length} (${[...per].map(([w, n]) => `${w} ${n}`).join(", ")})`,
    );
  }

  // notes
  if (s.coach.includeNotes !== false) {
    const notes = [...d.notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
    if (notes.length) {
      out.push("", "## Recent notes and ideas");
      for (const n of notes) {
        const gist =
          n.summary?.join(" ") ?? n.body ?? n.transcript?.map((x) => x.text).join(" ") ?? "";
        out.push(
          `- ${format(dt(n.createdAt), "d MMM")} ${n.type}: ${clip(n.title, 70)}${gist ? ` — ${clip(gist, 300)}` : ""}`,
        );
      }
    }
  }
  return out.join("\n");
}
