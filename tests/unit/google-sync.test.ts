import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/google/auth", () => ({
  getAccessToken: async () => "token",
  invalidateToken: () => {},
  NotConnected: class extends Error {},
  useGoogle: { setState: () => {} },
}));

import { startGoogleSync, stopGoogleSync } from "@/lib/google/sync";
import { useStore } from "@/lib/store";

/** In-memory Google Calendar behind fetch. */
type G = Record<string, unknown> & { id: string };
let cals: Record<string, { meta: Record<string, unknown>; events: Map<string, G> }>;
let calls: string[];
let next = 0;

function fakeFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const url = new URL(String(input));
  const path = decodeURIComponent(url.pathname.replace("/calendar/v3", ""));
  const method = init.method ?? "GET";
  calls.push(`${method} ${path}`);
  const ok = (body: unknown, status = 200) =>
    Promise.resolve(new Response(status === 204 ? null : JSON.stringify(body), { status }));
  if (path === "/users/me/calendarList")
    return ok({ items: Object.values(cals).map((c) => c.meta) });
  const m = path.match(/^\/calendars\/([^/]+)\/events(?:\/(.+))?$/)!;
  const calId = m[1] === "primary" ? "me@x.com" : m[1];
  const cal = cals[calId];
  if (method === "GET") return ok({ items: [...cal.events.values()] });
  if (method === "POST") {
    const ev = { ...JSON.parse(String(init.body)), id: `new${++next}`, etag: "1" };
    cal.events.set(ev.id, ev);
    return ok(ev);
  }
  const ev = cal.events.get(m[2]);
  if (!ev) return ok({ error: { message: "gone" } }, 404);
  if (method === "PATCH") {
    Object.assign(ev, JSON.parse(String(init.body)), { etag: "2" });
    return ok(ev);
  }
  cal.events.delete(m[2]);
  return ok(null, 204);
}

const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
};
const writes = () => calls.filter((c) => !c.startsWith("GET"));
const t = (h: number) => `2026-12-14T${String(h).padStart(2, "0")}:00:00Z`;

beforeEach(async () => {
  calls = [];
  cals = {
    "me@x.com": {
      meta: { id: "me@x.com", primary: true, accessRole: "owner" },
      events: new Map([
        [
          "std",
          { id: "std", summary: "Standup", start: { dateTime: t(9) }, end: { dateTime: t(10) } },
        ],
      ]),
    },
    team: {
      meta: { id: "team", accessRole: "reader", summary: "Team" },
      events: new Map([
        [
          "all",
          { id: "all", summary: "All hands", start: { dateTime: t(12) }, end: { dateTime: t(13) } },
        ],
      ]),
    },
  };
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
  useStore.getState().startFresh();
  useStore.setState({ events: [], ready: true });
  startGoogleSync();
  await settle();
});
afterEach(() => {
  stopGoogleSync();
  vi.unstubAllGlobals();
});

const find = (title: string) => useStore.getState().events.find((e) => e.title === title)!;

test("pulls events from every calendar you have", () => {
  expect(find("Standup").google?.eventId).toBe("std");
  expect(find("All hands").google?.readOnly).toBe(true);
  expect(writes()).toEqual([]);
});

test("moving or renaming a Google event updates it in Google", async () => {
  useStore
    .getState()
    .updateEvent(find("Standup").id, { title: "Daily standup", start: t(10), end: t(11) });
  await settle();
  expect(writes()).toEqual(["PATCH /calendars/me@x.com/events/std"]);
  const g = cals["me@x.com"].events.get("std")!;
  expect(g.summary).toBe("Daily standup");
  expect((g.start as { dateTime: string }).dateTime).toBe("2026-12-14T10:00:00.000Z");
});

test("events made in Liva are created in Google, then linked", async () => {
  const ev = useStore
    .getState()
    .addEvent({ title: "Focus: API", start: t(14), end: t(16), kind: "focus" });
  await settle();
  expect(writes()).toEqual(["POST /calendars/primary/events"]);
  const linked = useStore.getState().events.find((e) => e.id === ev.id)!;
  expect(linked.google?.eventId).toBe("new1");
  const g = cals["me@x.com"].events.get("new1")!;
  expect((g.extendedProperties as { private: Record<string, string> }).private.livaId).toBe(ev.id);
});

test("deleting in Liva deletes in Google; Undo puts it back", async () => {
  const ev = find("Standup");
  useStore.getState().deleteEvent(ev.id);
  await settle();
  expect(cals["me@x.com"].events.has("std")).toBe(false);
  useStore.getState().addEvent({ ...ev }); // what the Undo toast does
  await settle();
  expect(writes()).toEqual([
    "DELETE /calendars/me@x.com/events/std",
    "POST /calendars/primary/events",
  ]);
  expect(cals["me@x.com"].events.size).toBe(1);
});

test("view-only events can't be changed: the edit is undone, nothing is sent", async () => {
  useStore.getState().updateEvent(find("All hands").id, { title: "Mine now" });
  await settle();
  expect(find("All hands")).toBeTruthy();
  expect(writes()).toEqual([]);
});

test("Start fresh, sample data and sign-out never write anything to Google", async () => {
  useStore.getState().startFresh();
  await settle();
  expect(find("Standup")).toBeTruthy(); // Google's events stay
  useStore.getState().resetLocal();
  await settle();
  useStore.getState().resetDemo(); // loads 39 sample events
  await settle();
  expect(writes()).toEqual([]);
  expect(cals["me@x.com"].events.size).toBe(1);
});
