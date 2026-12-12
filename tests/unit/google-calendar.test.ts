import { expect, test } from "vitest";
import {
  colorFromHex,
  fromGoogle,
  patchBody,
  toGoogle,
  type GCalendar,
} from "@/lib/google/calendar";

const primary: GCalendar = {
  id: "me@example.com",
  primary: true,
  accessRole: "owner",
  backgroundColor: "#039be5",
};
const shared: GCalendar = {
  id: "team@group.calendar.google.com",
  accessRole: "reader",
  summary: "Team",
};

test("timed Google event → Liva event", () => {
  const e = fromGoogle(
    {
      id: "abc",
      summary: "Standup",
      start: { dateTime: "2026-12-14T09:00:00+05:30" },
      end: { dateTime: "2026-12-14T09:30:00+05:30" },
      attendees: [
        { email: "me@example.com", self: true },
        { email: "irshad@x.com", displayName: "Irshad K" },
      ],
      hangoutLink: "https://meet.google.com/xyz",
    },
    primary,
  )!;
  expect(e.id).toBe("g-abc");
  expect(e.start).toBe("2026-12-14T03:30:00.000Z");
  expect(e.kind).toBe("meeting");
  expect(e.color).toBe("blue");
  expect(e.joinUrl).toBe("https://meet.google.com/xyz");
  expect(e.attendees?.[1].initials).toBe("IK");
  expect(e.google).toMatchObject({ calendarId: "me@example.com", eventId: "abc", readOnly: false });
});

test("all-day: Google's exclusive end date becomes Liva's last day, and back", () => {
  const e = fromGoogle(
    { id: "d", summary: "Trip", start: { date: "2026-12-20" }, end: { date: "2026-12-23" } },
    primary,
  )!;
  expect(e.allDay).toBe(true);
  expect(new Date(e.start).getDate()).toBe(20);
  expect(new Date(e.end).getDate()).toBe(22);
  expect(toGoogle(e)).toMatchObject({ start: { date: "2026-12-20" }, end: { date: "2026-12-23" } });
});

test("view-only calendars, invites from others, declined and cancelled events", () => {
  const base = {
    start: { dateTime: "2026-12-14T09:00:00Z" },
    end: { dateTime: "2026-12-14T10:00:00Z" },
  };
  expect(fromGoogle({ id: "s", ...base }, shared)!.google!.readOnly).toBe(true);
  expect(fromGoogle({ id: "s", ...base }, shared)!.id).toMatch(/^g-[a-z0-9]+-s$/);
  expect(
    fromGoogle({ id: "i", ...base, organizer: { self: false } }, primary)!.google!.readOnly,
  ).toBe(true);
  expect(fromGoogle({ id: "c", ...base, status: "cancelled" }, primary)).toBeNull();
  expect(
    fromGoogle(
      { id: "x", ...base, attendees: [{ self: true, responseStatus: "declined" }] },
      primary,
    ),
  ).toBeNull();
});

test("Liva details survive the round trip through Google", () => {
  const e = fromGoogle(
    {
      id: "z",
      summary: "Deep work",
      start: { dateTime: "2026-12-14T09:00:00Z" },
      end: { dateTime: "2026-12-14T11:00:00Z" },
      extendedProperties: {
        private: {
          livaId: "ev-123",
          kind: "focus",
          taskId: "t1",
          goalId: "g1",
          protected: "1",
          focusMode: "1",
        },
      },
    },
    primary,
  )!;
  expect(e).toMatchObject({
    id: "ev-123",
    kind: "focus",
    taskId: "t1",
    goalId: "g1",
    protected: true,
    focusMode: true,
  });
});

test("patches send only what changed", () => {
  const e = fromGoogle(
    {
      id: "p",
      summary: "A",
      start: { dateTime: "2026-12-14T09:00:00Z" },
      end: { dateTime: "2026-12-14T10:00:00Z" },
    },
    primary,
  )!;
  expect(patchBody(e, { ...e })).toBeNull();
  expect(patchBody(e, { ...e, title: "B" })).toEqual({ summary: "B" });
  const moved = patchBody(e, {
    ...e,
    start: "2026-12-15T09:00:00.000Z",
    end: "2026-12-15T10:00:00.000Z",
  })!;
  expect(Object.keys(moved).sort()).toEqual(["end", "start"]);
  expect(patchBody(e, { ...e, color: "red" })).toEqual({ colorId: "11" });
});

test("calendar colours map to the nearest Liva colour", () => {
  expect(colorFromHex("#d50000")).toBe("red");
  expect(colorFromHex("#0b8043")).toBe("green");
  expect(colorFromHex("#8e24aa")).toBe("violet");
  expect(colorFromHex("#616161")).toBe("gray");
  expect(colorFromHex("#f6bf26")).toBe("orange");
});
