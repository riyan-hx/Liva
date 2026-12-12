import { addDays, setHours } from "date-fns";
import { expect, test } from "vitest";
import { historyGroups, historyStats } from "@/lib/history";
import type { Task } from "@/lib/types";

const now = setHours(new Date(2026, 11, 12), 15); // Sat Dec 12 2026, 3pm
let n = 0;
const done = (daysAgo: number, title = `t${n++}`): Task =>
  ({
    id: `id${n++}`,
    title,
    workspaceId: "ws",
    status: "done",
    completedAt: addDays(setHours(now, 10), -daysAgo).toISOString(),
    priority: "none",
    bucket: "scheduled",
    dueHasTime: false,
    rolledCount: 0,
    needsDecision: false,
    sortOrder: 0,
    createdAt: now.toISOString(),
  }) as Task;
const open = { ...done(0), id: "open", status: "not_started" } as Task;

test("stats: today, this week (Mon start), 7-day average and streak", () => {
  const tasks = [done(0), done(0), done(1), done(2), done(4), done(9), open];
  const s = historyStats(tasks, now, 14);
  expect(s.today).toBe(2);
  expect(s.week).toBe(5); // Mon 7 – Sat 12: days 0,1,2,4 ago
  expect(s.avg7).toBe(0.7); // 5 in last 7 days
  expect(s.streak).toBe(3); // today, yesterday, 2 days ago; gap at 3
  expect(s.daily).toHaveLength(14);
  expect(s.daily.at(-1)!.count).toBe(2);
});

test("streak still counts from yesterday when nothing is done yet today", () => {
  expect(historyStats([done(1), done(2)], now).streak).toBe(2);
  expect(historyStats([done(2)], now).streak).toBe(0);
});

test("groups: newest day first, range and search filter, open tasks excluded", () => {
  const tasks = [done(0, "Invoice ACME"), done(3, "Gym"), done(40, "Old invoice"), open];
  expect(historyGroups(tasks, now, "7d", "").map((g) => g.items.map((t) => t.title))).toEqual([
    ["Invoice ACME"],
    ["Gym"],
  ]);
  expect(
    historyGroups(tasks, now, "all", "invoice").flatMap((g) => g.items.map((t) => t.title)),
  ).toEqual(["Invoice ACME", "Old invoice"]);
});
