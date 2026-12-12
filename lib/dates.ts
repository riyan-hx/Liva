import {
  addDays,
  differenceInCalendarDays,
  endOfDay,
  format,
  isSameDay,
  parseISO,
  setHours,
  setMinutes,
  startOfDay,
  startOfWeek,
} from "date-fns";

export const iso = (d: Date) => d.toISOString();
export const dt = (s: string) => parseISO(s);

export function at(day: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  return setMinutes(setHours(startOfDay(day), h), m || 0);
}

export function weekStart(d: Date, weekStartsOn: 0 | 1 = 1) {
  return startOfWeek(d, { weekStartsOn });
}

export const fmtTime = (d: Date) => format(d, "h:mm a");
export const fmtRange = (a: Date, b: Date) => `${format(a, "h:mm")} – ${format(b, "h:mm a")}`;

export function minutesBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 60000);
}

/** Due chip state per DEV-HANDOFF §4. */
export function dueState(due: Date | null, hasTime: boolean, now: Date) {
  if (!due) return { kind: "none" as const, label: "Add date" };
  const days = differenceInCalendarDays(startOfDay(now), startOfDay(due));
  if (days > 0)
    return { kind: "overdue" as const, label: `Overdue · ${days} day${days > 1 ? "s" : ""}` };
  if (isSameDay(due, now))
    return { kind: "today" as const, label: hasTime ? `Today · ${fmtTime(due)}` : "Today" };
  return { kind: "upcoming" as const, label: format(due, "EEE, MMM d") };
}

export { addDays, endOfDay, format, isSameDay, startOfDay, differenceInCalendarDays };
