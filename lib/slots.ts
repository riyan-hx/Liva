import { addDays, addMinutes, startOfDay } from "date-fns";
import { at, dt, format, isSameDay } from "./dates";
import type { CalendarEvent } from "./types";

export interface Slot {
  start: Date;
  end: Date;
  label: string;
}

interface Opts {
  events: CalendarEvent[];
  durationMin: number;
  now: Date;
  workStart?: string;
  shutdownTime?: string;
  days?: number;
  /** Best-focus hours for deep work, e.g. [9, 11]. */
  bestHours?: [number, number];
}

const BUFFER_MIN = 10;

function roundUp15(d: Date) {
  const m = d.getMinutes();
  const up = Math.ceil(m / 15) * 15;
  const r = new Date(d);
  r.setSeconds(0, 0);
  r.setMinutes(up);
  return r;
}

/** Busy intervals for a day: timed events, with a 10 min buffer after meetings. */
function busyFor(events: CalendarEvent[], day: Date): [Date, Date][] {
  const out: [Date, Date][] = [];
  for (const e of events) {
    if (e.allDay || e.suggestedBy) continue;
    const s = dt(e.start);
    if (!isSameDay(s, day)) continue;
    let end = dt(e.end);
    if (e.kind === "meeting") end = addMinutes(end, BUFFER_MIN);
    out.push([s, end]);
  }
  out.sort((a, b) => a[0].getTime() - b[0].getTime());
  const merged: [Date, Date][] = [];
  for (const iv of out) {
    const last = merged[merged.length - 1];
    if (last && iv[0] <= last[1]) {
      if (iv[1] > last[1]) last[1] = iv[1];
    } else merged.push([new Date(iv[0]), new Date(iv[1])]);
  }
  return merged;
}

function gapsFor(
  events: CalendarEvent[],
  day: Date,
  from: Date,
  to: Date,
): { start: Date; end: Date }[] {
  const gaps: { start: Date; end: Date }[] = [];
  let cursor = from;
  for (const [s, e] of busyFor(events, day)) {
    if (e <= cursor) continue;
    if (s > cursor) gaps.push({ start: cursor, end: s < to ? s : to });
    if (e > cursor) cursor = e;
    if (cursor >= to) break;
  }
  if (cursor < to) gaps.push({ start: cursor, end: to });
  return gaps.filter((g) => g.end > g.start);
}

/** Free-slot finder (DEV-HANDOFF §6.2). Returns up to three ranked, non-overlapping suggestions. */
export function findSlots({
  events,
  durationMin,
  now,
  workStart = "08:00",
  shutdownTime = "21:00",
  days = 7,
  bestHours,
}: Opts): Slot[] {
  const candidates: Slot[] = [];
  const earliestStart = addMinutes(now, 15);
  for (let i = 0; i < days; i++) {
    const day = addDays(startOfDay(now), i);
    const from = new Date(Math.max(at(day, workStart).getTime(), earliestStart.getTime()));
    const to = at(day, shutdownTime);
    for (const g of gapsFor(events, day, roundUp15(from), to)) {
      const start = roundUp15(g.start);
      if (addMinutes(start, durationMin) <= g.end) {
        candidates.push({ start, end: addMinutes(start, durationMin), label: "" });
      }
    }
    // a slot starting right after shutdown is always offered for today
    if (i === 0) {
      const after = at(day, shutdownTime);
      if (
        after > earliestStart &&
        !busyFor(events, day).some(([s, e]) => s < addMinutes(after, durationMin) && e > after)
      ) {
        candidates.push({
          start: after,
          end: addMinutes(after, durationMin),
          label: "After shutdown",
        });
      }
    }
  }
  if (!candidates.length) return [];

  const inBest = (s: Slot) =>
    bestHours && s.start.getHours() >= bestHours[0] && s.start.getHours() < bestHours[1];
  const pool = candidates.filter((c) => c.label !== "After shutdown");
  const ordered = bestHours && durationMin >= 60 ? [...pool.filter(inBest), ...pool] : pool;

  const picks: Slot[] = [];
  const push = (s: Slot | undefined, label: string) => {
    if (!s) return;
    if (picks.some((p) => p.start.getTime() === s.start.getTime())) return;
    picks.push({ ...s, label });
  };
  const first = ordered[0];
  if (first) {
    push(
      first,
      isSameDay(first.start, now)
        ? "Best fit · before shutdown"
        : `Earliest · ${format(first.start, "EEE")}`,
    );
  }
  const startOfNextDay = pool.find(
    (c) => !isSameDay(c.start, now) && c.start.getHours() <= Number(workStart.split(":")[0]) + 1,
  );
  push(startOfNextDay, "Start of day");
  push(
    candidates.find((c) => c.label === "After shutdown"),
    "After shutdown",
  );
  for (const c of pool) {
    if (picks.length >= 3) break;
    push(c, `${format(c.start, "EEE")} · ${format(c.start, "h:mm a")}`);
  }
  return picks.slice(0, 3);
}

/** Free minutes in the work window of one day (Unfinished rail). */
export function dayCapacity(
  events: CalendarEvent[],
  day: Date,
  opts: { now: Date; workStart?: string; shutdownTime?: string },
) {
  const { now, workStart = "08:00", shutdownTime = "21:00" } = opts;
  const start =
    isSameDay(day, now) && now > at(day, workStart) ? roundUp15(now) : at(day, workStart);
  const end = at(day, shutdownTime);
  if (end <= start) return { freeMin: 0, tone: "red" as const };
  let freeMin = Math.round((end.getTime() - start.getTime()) / 60000);
  for (const [s, e] of busyFor(events, day)) {
    const a = s < start ? start : s;
    const b = e > end ? end : e;
    if (b > a) freeMin -= Math.round((b.getTime() - a.getTime()) / 60000);
  }
  freeMin = Math.max(0, freeMin);
  const tone =
    freeMin >= 120 ? ("green" as const) : freeMin >= 60 ? ("orange" as const) : ("red" as const);
  return { freeMin, tone };
}

/** True when [start,end) overlaps any timed event (ignores suggestions). */
export function overlaps(events: CalendarEvent[], start: Date, end: Date, ignoreId?: string) {
  return events.some(
    (e) =>
      !e.allDay && !e.suggestedBy && e.id !== ignoreId && dt(e.start) < end && dt(e.end) > start,
  );
}
