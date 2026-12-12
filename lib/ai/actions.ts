import { format } from "date-fns";
import { dt } from "../dates";
import type {
  CalendarEvent,
  CoachAction,
  EventColor,
  EventKind,
  Goal,
  Memory,
  MemoryKind,
  Priority,
  Task,
  TaskStatus,
} from "../types";

/** The flat shape the model returns for each change (see the response schema in the API route). */
export interface RawAction {
  type?: string;
  id?: string;
  title?: string;
  start?: string;
  end?: string;
  color?: string;
  kind?: string;
  taskId?: string;
  protected?: boolean;
  dueAt?: string;
  clearDue?: boolean;
  dueHasTime?: boolean;
  priority?: string;
  estimateMin?: number;
  status?: string;
  bucket?: string;
  workspaceId?: string;
  goalId?: string;
  current?: number;
  text?: string;
  memoryKind?: string;
}

interface Data {
  events: CalendarEvent[];
  tasks: Task[];
  goals: Goal[];
  memories: Memory[];
  workspaces: { id: string }[];
}

const COLORS: EventColor[] = ["gray", "violet", "blue", "green", "red", "orange"];
const KINDS: EventKind[] = ["meeting", "focus", "task_block", "personal"];
const PRIORITIES: Priority[] = ["none", "low", "medium", "high"];
const STATUSES: TaskStatus[] = ["not_started", "in_progress", "review", "blocked", "done"];
const BUCKETS: Task["bucket"][] = ["scheduled", "inbox", "someday"];
const MEMORY_KINDS: MemoryKind[] = ["fact", "strength", "struggle", "preference", "pattern"];

const pick = <T extends string>(v: string | undefined, list: T[]) =>
  list.includes(v as T) ? (v as T) : undefined;
const text = (v: unknown, max = 200) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;

/** "2026-12-14T09:30" (local wall clock) → ISO. Rejects junk and far-off dates. */
export function localTime(v: unknown, now = new Date()): string | undefined {
  if (typeof v !== "string") return;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(v.trim());
  if (!m) return;
  const d = new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
  if (isNaN(+d) || Math.abs(+d - +now) > 400 * 86400_000) return;
  return d.toISOString();
}

/** Titles of timed events overlapping [start, end), ignoring `except`. */
function clashes(events: CalendarEvent[], start: string, end: string, except?: string) {
  return events
    .filter((e) => !e.allDay && !e.suggestedBy && e.id !== except && e.start < end && start < e.end)
    .map((e) => `“${e.title}”`);
}
const warn = (c: string[]) => (c.length ? ` · overlaps ${c.slice(0, 2).join(", ")}` : "");

const when = (iso: string, allDay = false) =>
  format(dt(iso), allDay ? "EEE d MMM" : "EEE d MMM, h:mm a");

/**
 * Turns the model's suggestions into safe actions: unknown ids, read-only Google events,
 * bad dates and duplicates are dropped. Returns a readable line for each kept action.
 */
export function checkActions(raw: RawAction[] | undefined, d: Data, now = new Date()) {
  const actions: CoachAction[] = [];
  const labels: string[] = [];
  const dropped: string[] = [];
  const seen = new Set<string>();
  const ev = (id?: string) => d.events.find((e) => e.id === id);
  const task = (id?: string) => d.tasks.find((t) => t.id === id);
  const add = (a: CoachAction, label: string) => {
    const key = JSON.stringify(a);
    if (seen.has(key)) return;
    seen.add(key);
    actions.push(a);
    labels.push(label);
  };

  for (const r of (raw ?? []).slice(0, 30)) {
    switch (r.type) {
      case "event.create": {
        const title = text(r.title, 120);
        const start = localTime(r.start, now);
        const end = localTime(r.end, now);
        if (!title || !start || !end || end <= start || +dt(end) - +dt(start) > 12 * 3600_000) {
          dropped.push("an event with a bad time");
          break;
        }
        add(
          {
            type: "event.create",
            title,
            start,
            end,
            color: pick(r.color, COLORS),
            kind: pick(r.kind, KINDS),
            taskId: task(r.taskId)?.id,
            protected: r.protected === true || undefined,
          },
          `Add “${title}” · ${when(start)}${warn(clashes(d.events, start, end))}`,
        );
        break;
      }
      case "event.update": {
        const e = ev(r.id);
        if (!e) {
          dropped.push("a change to an event that doesn't exist");
          break;
        }
        if (e.google?.readOnly) {
          dropped.push(`“${e.title}” (view-only Google event)`);
          break;
        }
        const start = localTime(r.start, now);
        const end = localTime(r.end, now);
        const a: CoachAction = {
          type: "event.update",
          id: e.id,
          title: text(r.title, 120),
          start,
          end,
          color: pick(r.color, COLORS),
          protected: typeof r.protected === "boolean" ? r.protected : undefined,
        };
        // a new start without an end keeps the length
        if (a.start && !a.end)
          a.end = new Date(+dt(a.start) + (+dt(e.end) - +dt(e.start))).toISOString();
        if (a.start && a.end && a.end <= a.start) {
          dropped.push(`a bad time for “${e.title}”`);
          break;
        }
        const bits = [
          a.start && `move to ${when(a.start)}`,
          !a.start && a.end && `end at ${format(dt(a.end), "h:mm a")}`,
          a.title && a.title !== e.title && `rename to “${a.title}”`,
          a.color && a.color !== e.color && `colour ${a.color}`,
          a.protected === true && !e.protected && "protect",
          a.protected === false && e.protected && "unprotect",
        ].filter(Boolean);
        if (!bits.length) break;
        add(
          a,
          `“${e.title}”: ${bits.join(", ")}${a.start && a.end ? warn(clashes(d.events, a.start, a.end, e.id)) : ""}`,
        );
        break;
      }
      case "event.delete": {
        const e = ev(r.id);
        if (!e || e.google?.readOnly) {
          dropped.push("an event it can't delete");
          break;
        }
        add({ type: "event.delete", id: e.id }, `Remove “${e.title}” (${when(e.start, e.allDay)})`);
        break;
      }
      case "task.create": {
        const title = text(r.title, 160);
        if (!title) break;
        const dueAt = localTime(r.dueAt, now);
        const dueHasTime = !!dueAt && (r.dueHasTime ?? /T\d\d:\d\d/.test(r.dueAt ?? ""));
        add(
          {
            type: "task.create",
            title,
            dueAt,
            dueHasTime,
            priority: pick(r.priority, PRIORITIES),
            estimateMin: clampMin(r.estimateMin),
            workspaceId: d.workspaces.find((w) => w.id === r.workspaceId)?.id,
            goalId: d.goals.find((g) => g.id === r.goalId)?.id,
          },
          `New task “${title}”${dueAt ? ` · ${when(dueAt, !dueHasTime)}` : ""}`,
        );
        break;
      }
      case "task.update": {
        const t = task(r.id);
        if (!t) {
          dropped.push("a change to a task that doesn't exist");
          break;
        }
        const dueAt = r.clearDue ? null : localTime(r.dueAt, now);
        const a: CoachAction = {
          type: "task.update",
          id: t.id,
          title: text(r.title, 160),
          dueAt,
          dueHasTime: dueAt ? (r.dueHasTime ?? /T\d\d:\d\d/.test(r.dueAt ?? "")) : undefined,
          priority: pick(r.priority, PRIORITIES),
          estimateMin: clampMin(r.estimateMin),
          status: pick(r.status, STATUSES),
          bucket: pick(r.bucket, BUCKETS),
        };
        const bits = [
          a.status === "done" && "mark done",
          a.status && a.status !== "done" && a.status !== t.status && a.status.replace("_", " "),
          a.dueAt && `due ${when(a.dueAt, !a.dueHasTime)}`,
          a.dueAt === null && "remove the date",
          a.priority && a.priority !== t.priority && `priority ${a.priority}`,
          a.estimateMin && a.estimateMin !== t.estimateMin && `${a.estimateMin} min`,
          a.title && a.title !== t.title && `rename to “${a.title}”`,
          a.bucket && a.bucket !== t.bucket && `move to ${a.bucket}`,
        ].filter(Boolean);
        if (!bits.length) break;
        add(a, `“${t.title}”: ${bits.join(", ")}`);
        break;
      }
      case "task.delete": {
        const t = task(r.id);
        if (!t) break;
        add({ type: "task.delete", id: t.id }, `Delete task “${t.title}”`);
        break;
      }
      case "goal.progress": {
        const g = d.goals.find((x) => x.id === r.id);
        if (!g || typeof r.current !== "number" || !isFinite(r.current) || r.current < 0) break;
        add(
          { type: "goal.progress", id: g.id, current: r.current },
          `“${g.title}”: progress ${g.metric.current} → ${r.current} ${g.metric.unit ?? ""}`.trim(),
        );
        break;
      }
      case "memory.add": {
        const t = text(r.text, 240);
        if (!t || d.memories.some((m) => m.text.toLowerCase() === t.toLowerCase())) break;
        add(
          { type: "memory.add", text: t, kind: pick(r.memoryKind, MEMORY_KINDS) ?? "fact" },
          `Remember: ${t}`,
        );
        break;
      }
      case "memory.delete": {
        const m = d.memories.find((x) => x.id === r.id);
        if (!m) break;
        add({ type: "memory.delete", id: m.id }, `Forget: ${m.text}`);
        break;
      }
    }
  }
  return { actions, labels, dropped };
}

const clampMin = (v: unknown) =>
  typeof v === "number" && isFinite(v) && v >= 5 && v <= 720 ? Math.round(v) : undefined;

/** Memory-only plans are low-risk; deletes always wait for a tap. */
export const onlyMemory = (a: CoachAction[]) => a.every((x) => x.type.startsWith("memory."));
export const hasDelete = (a: CoachAction[]) =>
  a.some((x) => x.type === "event.delete" || x.type === "task.delete");
