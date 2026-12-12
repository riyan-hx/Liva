import { addDays, differenceInCalendarDays, startOfDay, startOfWeek } from "date-fns";
import type { Task } from "./types";

/** When a done task was finished (older data may lack completedAt). */
export const doneAt = (t: Task): Date | null =>
  t.completedAt ? new Date(t.completedAt) : t.dueAt ? new Date(t.dueAt) : null;

export const isDone = (t: Task) => t.status === "done";

export interface HistoryStats {
  today: number;
  week: number;
  /** Average per day over the last 7 days, one decimal. */
  avg7: number;
  /** Consecutive days with at least one completion, ending today (or yesterday if today is empty). */
  streak: number;
  /** Oldest → newest, the last `days` days including today. */
  daily: { date: Date; count: number }[];
}

export function historyStats(tasks: Task[], now: Date, days = 14): HistoryStats {
  const today0 = startOfDay(now);
  const counts = new Map<number, number>();
  for (const t of tasks) {
    if (!isDone(t)) continue;
    const d = doneAt(t);
    if (!d) continue;
    const k = +startOfDay(d);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const on = (d: Date) => counts.get(+startOfDay(d)) ?? 0;

  const daily = Array.from({ length: days }, (_, i) => {
    const date = addDays(today0, i - days + 1);
    return { date, count: on(date) };
  });

  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  let week = 0;
  for (const [k, n] of counts) if (k >= +weekStart && k <= +today0) week += n;

  let last7 = 0;
  for (let i = 0; i < 7; i++) last7 += on(addDays(today0, -i));

  let streak = 0;
  let cursor = on(today0) > 0 ? today0 : addDays(today0, -1);
  while (on(cursor) > 0) {
    streak++;
    cursor = addDays(cursor, -1);
  }

  return { today: on(today0), week, avg7: Math.round((last7 / 7) * 10) / 10, streak, daily };
}

export type Range = "7d" | "30d" | "all";

/** Done tasks in range matching the query, newest first, grouped by finish day. */
export function historyGroups(tasks: Task[], now: Date, range: Range, query: string) {
  const q = query.trim().toLowerCase();
  const done = tasks
    .filter(isDone)
    .map((t) => ({ t, at: doneAt(t) }))
    .filter(({ t, at }) => {
      if (!at) return false;
      if (range !== "all") {
        const age = differenceInCalendarDays(now, at);
        if (age >= (range === "7d" ? 7 : 30)) return false;
      }
      return !q || t.title.toLowerCase().includes(q) || (t.notes ?? "").toLowerCase().includes(q);
    })
    .sort((a, b) => +b.at! - +a.at!);
  const map = new Map<number, Task[]>();
  for (const { t, at } of done) {
    const k = +startOfDay(at!);
    map.set(k, [...(map.get(k) ?? []), t]);
  }
  return [...map.entries()].map(([k, items]) => ({ date: new Date(k), items }));
}
