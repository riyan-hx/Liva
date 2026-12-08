import { differenceInCalendarDays } from "date-fns";
import { dt } from "./dates";
import type { CalendarEvent, Goal, Season } from "./types";

export type GoalStatus = "on_track" | "adjust" | "off_track";

/** Goal status (DEV-HANDOFF §6.4): compare progress to the straight-line expectation. */
export function goalStatus(goal: Goal, season: Season, now: Date): GoalStatus {
  const total = Math.max(1, differenceInCalendarDays(dt(season.endDate), dt(season.startDate)));
  const daysIn = Math.min(total, Math.max(0, differenceInCalendarDays(now, dt(season.startDate))));
  const expected = goal.metric.target * (daysIn / total);
  if (expected <= 0) return "on_track";
  const ratio = goal.metric.current / expected;
  return ratio >= 0.9 ? "on_track" : ratio >= 0.7 ? "adjust" : "off_track";
}

/** Share of scheduled blocks (this season, so far) that were completed rather than missed. */
export function plansKept(events: CalendarEvent[], season: Season, now: Date) {
  const blocks = events.filter(
    (e) =>
      (e.kind === "task_block" || e.kind === "focus") &&
      !e.suggestedBy &&
      dt(e.start) >= dt(season.startDate) &&
      dt(e.end) <= now,
  );
  if (!blocks.length) return 100;
  return Math.round((blocks.filter((b) => !b.missed).length / blocks.length) * 100);
}

export interface Drift {
  goalId: string;
  weekday: number;
  band: "morning" | "afternoon" | "evening";
  count: number;
}

const bandOf = (h: number) => (h < 12 ? "morning" : h < 17 ? "afternoon" : "evening");

/** Drift: a goal's blocks missed ≥ 2× on the same weekday and time band within 3 weeks. */
export function detectDrift(events: CalendarEvent[], now: Date): Drift[] {
  const cutoff = now.getTime() - 21 * 86400000;
  const tally = new Map<string, Drift>();
  for (const e of events) {
    if (!e.goalId || !e.missed || dt(e.start).getTime() < cutoff) continue;
    const s = dt(e.start);
    const key = `${e.goalId}|${s.getDay()}|${bandOf(s.getHours())}`;
    const cur = tally.get(key) ?? {
      goalId: e.goalId,
      weekday: s.getDay(),
      band: bandOf(s.getHours()),
      count: 0,
    };
    cur.count++;
    tally.set(key, cur);
  }
  return [...tally.values()].filter((d) => d.count >= 2);
}
