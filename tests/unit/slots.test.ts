import { describe, expect, it } from "vitest";
import { dayCapacity, findSlots, overlaps } from "@/lib/slots";
import type { CalendarEvent } from "@/lib/types";

const now = new Date(2026, 0, 13, 10, 24);
const ev = (
  h1: number,
  m1: number,
  h2: number,
  m2: number,
  extra: Partial<CalendarEvent> = {},
  day = 13,
): CalendarEvent => ({
  id: `${day}-${h1}${m1}`,
  title: "x",
  start: new Date(2026, 0, day, h1, m1).toISOString(),
  end: new Date(2026, 0, day, h2, m2).toISOString(),
  allDay: false,
  kind: "meeting",
  color: "blue",
  protected: false,
  focusMode: false,
  ...extra,
});

describe("findSlots", () => {
  const events = [
    ev(9, 0, 11, 0),
    ev(11, 30, 12, 0),
    ev(13, 0, 13, 45, { kind: "task_block" }),
    ev(15, 0, 16, 30, { protected: true, kind: "focus" }),
  ];

  it("never overlaps meetings or protected blocks and starts after now+15", () => {
    const slots = findSlots({ events, durationMin: 30, now });
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.length).toBeLessThanOrEqual(3);
    for (const s of slots) {
      expect(overlaps(events, s.start, s.end)).toBe(false);
      expect(s.start.getTime()).toBeGreaterThanOrEqual(now.getTime() + 15 * 60000);
    }
  });

  it("adds a 10 minute buffer after meetings", () => {
    const slots = findSlots({ events, durationMin: 30, now });
    // meeting ends 12:00 → buffer → earliest today is 12:15
    expect(slots[0].start.getHours() * 60 + slots[0].start.getMinutes()).toBe(12 * 60 + 15);
    expect(slots[0].label).toMatch(/Best fit/);
  });

  it("offers a start-of-day and an after-shutdown slot", () => {
    const labels = findSlots({ events, durationMin: 30, now }).map((s) => s.label);
    expect(labels).toContain("Start of day");
    expect(labels).toContain("After shutdown");
  });

  it("skips gaps that are too short", () => {
    const tight = [ev(11, 0, 11, 40), ev(11, 50, 22, 0)];
    const slots = findSlots({ events: tight, durationMin: 60, now });
    expect(
      slots.every(
        (s) => s.start.getDate() !== 13 || s.label === "After shutdown" || s.start.getHours() < 11,
      ),
    ).toBe(true);
  });

  it("returns nothing when the week is full", () => {
    const full = Array.from({ length: 7 }, (_, i) => ev(0, 0, 23, 59, {}, 13 + i));
    expect(findSlots({ events: full, durationMin: 30, now, days: 7 })).toEqual([]);
  });
});

describe("dayCapacity", () => {
  const day = new Date(2026, 0, 14);
  it("colours by free time", () => {
    expect(dayCapacity([], day, { now }).tone).toBe("green");
    expect(dayCapacity([ev(8, 0, 19, 30, {}, 14)], day, { now }).tone).toBe("orange");
    expect(dayCapacity([ev(8, 0, 20, 30, {}, 14)], day, { now }).tone).toBe("red");
  });
});
