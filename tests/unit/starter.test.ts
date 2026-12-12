import { act } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { isDemoId } from "@/lib/starter";
import { useStore } from "@/lib/store";

let mineTask = "";
let googleId = "";
beforeEach(() => {
  act(() => {
    useStore.getState().resetDemo(); // full demo content, like a new account
    useStore.getState().updateSettings({ starterPlan: undefined });
    mineTask = useStore.getState().addTask({ title: "buy groceries" }).id;
    const g = useStore.getState().addEvent({
      title: "Doctor",
      start: new Date(Date.now() + 86400_000).toISOString(),
      end: new Date(Date.now() + 86400_000 + 3600_000).toISOString(),
      color: "blue",
      google: { calendarId: "primary", eventId: "abc" },
    });
    googleId = g.id;
  });
});

test("demo ids are told apart from ids Liva makes", () => {
  for (const id of ["t3", "e12", "mem1", "g-evo", "season-1", "th2", "pi1"])
    expect(isDemoId(id)).toBe(true);
  for (const id of ["mxk9rgfx5yitb2", "g-0000", "abc"]) expect(isDemoId(id)).toBe(false);
  expect(isDemoId(useStore.getState().addTask({ title: "x" }).id)).toBe(false);
});

test("replaces the demo with the starter plan, keeps your things, and Undo brings the demo back", () => {
  const demoTasks = useStore.getState().tasks.length;
  act(() => useStore.getState().applyStarterPlan());
  const s = useStore.getState();
  // demo gone everywhere
  for (const k of [
    "tasks",
    "events",
    "notes",
    "posts",
    "goals",
    "milestones",
    "threads",
    "messages",
  ] as const)
    expect((s[k] as { id: string }[]).filter((x) => isDemoId(x.id) && x.id !== "season-1")).toEqual(
      [],
    );
  // yours kept
  expect(s.tasks.some((t) => t.id === mineTask)).toBe(true);
  expect(s.events.some((e) => e.id === googleId)).toBe(true);
  expect(s.memories.length).toBeGreaterThan(0);
  // starter added
  expect(s.goals.map((g) => g.title)).toEqual([
    "Host the Lumid AI panel discussion (20 Dec)",
    "Launch Lumid Evo v1",
    "Grow LUMID Studio retainers",
    "Finish the final-year project",
    "Post 3 times a week",
  ]);
  expect(s.milestones.length).toBe(18);
  expect(s.tasks.some((t) => t.title === "Write the Evo v1 launch checklist")).toBe(true);
  expect(s.notes[0].title).toBe("Season 1 plan");
  expect(s.events.some((e) => e.title.startsWith("Deep work"))).toBe(true);
  // the panel is on 20 Dec, about 25 guests, in the Meetings colour
  const panel = s.events.find((e) => e.title.startsWith("Lumid AI panel"))!;
  expect(panel.start.slice(5, 10)).toMatch(/12-20|12-19/); // UTC vs local
  expect(panel.color).toBe("blue");
  // no shutdown block; free time 23:00-00:30 every night, in the Personal colour
  expect(s.events.some((e) => /shutdown/i.test(e.title))).toBe(false);
  const free = s.events.filter((e) => e.title === "Free time");
  expect(free.length).toBeGreaterThan(5);
  expect(free.every((e) => e.color === "orange")).toBe(true);
  expect(new Date(free[0].start).getHours()).toBe(23);
  expect(new Date(free[0].end).getHours()).toBe(0);
  expect(new Date(free[0].end).getMinutes()).toBe(30);
  // your other calendar events from before are cleared
  expect(s.events.filter((e) => !e.google && isDemoId(e.id))).toEqual([]);
  expect(s.streak.days).toBe(0);
  // the rhythm never overlaps your Google events
  const doc = s.events.find((e) => e.id === googleId)!;
  expect(
    s.events.filter((e) => !e.allDay && !e.google && e.start < doc.end && doc.start < e.end),
  ).toEqual([]);

  // runs once
  const n = s.tasks.length;
  act(() => useStore.getState().applyStarterPlan());
  expect(useStore.getState().tasks.length).toBe(n);

  // Undo
  act(() => useStore.getState().toasts.at(-1)!.undo!());
  expect(useStore.getState().tasks.length).toBe(demoTasks);
  expect(useStore.getState().goals.some((g) => g.id === "g-evo")).toBe(true);
});
