import { describe, expect, it } from "vitest";
import { detectDrift, goalStatus, plansKept } from "@/lib/goals";
import type { CalendarEvent, Goal, Season } from "@/lib/types";

const season: Season = {
  id: "s",
  name: "S",
  startDate: new Date(2026, 0, 1).toISOString(),
  endDate: new Date(2026, 2, 26).toISOString(),
};
const goal = (current: number): Goal => ({
  id: "g",
  seasonId: "s",
  workspaceId: "w",
  title: "g",
  color: "violet",
  metric: { label: "eps", current, target: 12 },
  cadence: { sessionsPerWeek: 3, hoursPerWeek: 6 },
});
const mid = new Date(2026, 1, 12); // ~half-way

describe("goalStatus", () => {
  it("maps ratio to on_track / adjust / off_track", () => {
    expect(goalStatus(goal(6), season, mid)).toBe("on_track");
    expect(goalStatus(goal(5), season, mid)).toBe("adjust");
    expect(goalStatus(goal(2), season, mid)).toBe("off_track");
  });
  it("is on track at the very start", () => {
    expect(goalStatus(goal(0), season, new Date(2026, 0, 1))).toBe("on_track");
  });
});

const block = (day: number, missed: boolean): CalendarEvent => ({
  id: String(day),
  title: "b",
  start: new Date(2026, 0, day, 9).toISOString(),
  end: new Date(2026, 0, day, 10).toISOString(),
  allDay: false,
  kind: "task_block",
  color: "violet",
  protected: false,
  focusMode: false,
  goalId: "g",
  missed,
});

describe("plansKept / drift", () => {
  const now = new Date(2026, 0, 30);
  it("computes the kept percentage", () => {
    expect(
      plansKept([block(5, false), block(6, false), block(7, true), block(8, false)], season, now),
    ).toBe(75);
  });
  it("flags repeated misses on the same weekday and band", () => {
    const drift = detectDrift(
      [block(12, true), block(19, true), block(26, false)],
      new Date(2026, 0, 28),
    );
    expect(drift).toHaveLength(1);
    expect(drift[0]).toMatchObject({ goalId: "g", band: "morning", count: 2 });
  });
  it("ignores one-off misses", () => {
    expect(detectDrift([block(12, true)], new Date(2026, 0, 28))).toEqual([]);
  });
});
