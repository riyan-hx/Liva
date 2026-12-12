import { addDays, differenceInCalendarDays, endOfDay, startOfDay } from "date-fns";
import { dt, iso } from "./dates";
import type { CalendarEvent, Task, UserSettings } from "./types";

/** Nightly rollover (DEV-HANDOFF §6.3). Pure: returns new arrays and the number of tasks rolled. */
export function rollover(
  tasks: Task[],
  events: CalendarEvent[],
  now: Date,
  settings: Pick<UserSettings, "todo">,
) {
  const eod = endOfDay(now);
  const tomorrow = addDays(startOfDay(now), 1);
  let count = 0;
  const rolledIds = new Set<string>();

  const nextTasks = tasks.map((t) => {
    if (t.status === "done" || t.bucket !== "scheduled" || !t.dueAt || dt(t.dueAt) > eod) return t;
    count++;
    rolledIds.add(t.id);
    const due = dt(t.dueAt);
    let dueAt = t.dueAt;
    if (settings.todo.carryOverUnfinished) {
      const d = new Date(tomorrow);
      if (t.dueHasTime) d.setHours(due.getHours(), due.getMinutes());
      dueAt = iso(d);
    }
    return {
      ...t,
      dueAt,
      rolledCount: t.rolledCount + 1,
      lastRolledAt: iso(now),
      needsDecision: true,
      timeBlockId: undefined,
    };
  });

  const nextEvents = events.map((e) =>
    e.taskId && rolledIds.has(e.taskId) && dt(e.end) <= eod
      ? { ...e, missed: true, taskId: undefined }
      : e,
  );
  return { tasks: nextTasks, events: nextEvents, count };
}

export type DecisionGroup = "yesterday" | "week" | "older";

export function decisionGroup(t: Task, now: Date): DecisionGroup {
  const age = differenceInCalendarDays(now, t.lastRolledAt ? dt(t.lastRolledAt) : now);
  return age <= 1 ? "yesterday" : age <= 7 ? "week" : "older";
}

/** Next shutdown moment on or after `now`, e.g. today 21:00 or tomorrow 21:00. */
export function nextShutdown(now: Date, shutdownTime: string) {
  const [h, m] = shutdownTime.split(":").map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d <= now ? addDays(d, 1) : d;
}
