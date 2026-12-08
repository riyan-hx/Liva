import { describe, expect, it } from "vitest";
import { decisionGroup, rollover } from "@/lib/rollover";
import type { Task } from "@/lib/types";

const now = new Date(2026, 0, 13, 21, 0);
const base: Task = {
  id: "a",
  workspaceId: "w",
  title: "t",
  dueHasTime: false,
  priority: "none",
  status: "not_started",
  bucket: "scheduled",
  rolledCount: 0,
  needsDecision: false,
  sortOrder: 0,
  createdAt: now.toISOString(),
};
const settings = { todo: { carryOverUnfinished: true } } as never;

describe("rollover", () => {
  it("moves unfinished tasks to tomorrow and bumps rolledCount", () => {
    const due = new Date(2026, 0, 13, 16, 30).toISOString();
    const r = rollover([{ ...base, dueAt: due, dueHasTime: true }], [], now, settings);
    expect(r.count).toBe(1);
    const t = r.tasks[0];
    expect(new Date(t.dueAt!).getDate()).toBe(14);
    expect(new Date(t.dueAt!).getHours()).toBe(16);
    expect(t.rolledCount).toBe(1);
    expect(t.needsDecision).toBe(true);
  });

  it("leaves done, future, someday and undated tasks alone", () => {
    const tasks: Task[] = [
      { ...base, id: "1", status: "done", dueAt: new Date(2026, 0, 13).toISOString() },
      { ...base, id: "2", dueAt: new Date(2026, 0, 15).toISOString() },
      { ...base, id: "3", bucket: "someday", dueAt: new Date(2026, 0, 12).toISOString() },
      { ...base, id: "4" },
    ];
    const r = rollover(tasks, [], now, settings);
    expect(r.count).toBe(0);
    expect(r.tasks).toEqual(tasks);
  });

  it("keeps the date when carry-over is off but still counts the roll", () => {
    const due = new Date(2026, 0, 12).toISOString();
    const r = rollover([{ ...base, dueAt: due }], [], now, {
      todo: { carryOverUnfinished: false },
    } as never);
    expect(r.tasks[0].dueAt).toBe(due);
    expect(r.tasks[0].rolledCount).toBe(1);
  });

  it("unlinks past time blocks and marks them missed", () => {
    const due = new Date(2026, 0, 13, 9).toISOString();
    const ev = {
      id: "e",
      taskId: "a",
      start: due,
      end: new Date(2026, 0, 13, 10).toISOString(),
    } as never;
    const r = rollover([{ ...base, dueAt: due, timeBlockId: "e" }], [ev], now, settings);
    expect(r.tasks[0].timeBlockId).toBeUndefined();
    expect(r.events[0]).toMatchObject({ missed: true });
  });

  it("groups decisions by roll age", () => {
    const g = (daysAgo: number) =>
      decisionGroup({ ...base, lastRolledAt: new Date(2026, 0, 13 - daysAgo).toISOString() }, now);
    expect([g(1), g(4), g(9)]).toEqual(["yesterday", "week", "older"]);
  });
});
