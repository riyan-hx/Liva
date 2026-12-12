import { describe, expect, it } from "vitest";
import { parseQuickAdd } from "@/lib/quickadd";

const now = new Date(2026, 0, 13, 10, 24); // Tue 13 Jan 2026
const ctx = {
  now,
  workspaces: [
    { id: "ai", name: "LUMID AI" },
    { id: "studio", name: "LUMID Studio" },
    { id: "college", name: "College" },
  ],
  goals: [{ id: "evo", title: "Evo launch" }],
};

describe("parseQuickAdd", () => {
  it("parses the QA acceptance sentence", () => {
    const r = parseQuickAdd("Send invoice to PlaneX tomorrow 3pm !high 30m #studio", ctx);
    expect(r.title).toBe("Send invoice to PlaneX");
    expect(r.priority).toBe("high");
    expect(r.estimateMin).toBe(30);
    expect(r.workspaceId).toBe("studio");
    expect(r.dueHasTime).toBe(true);
    expect(r.dueAt?.getDate()).toBe(14);
    expect(r.dueAt?.getHours()).toBe(15);
  });

  it("handles tmr, tonight, weekdays and numeric dates", () => {
    expect(parseQuickAdd("call mum tmr", ctx).dueAt?.getDate()).toBe(14);
    expect(parseQuickAdd("review deck friday", ctx).dueAt?.getDay()).toBe(5);
    const d = parseQuickAdd("renew domain jan 20", ctx).dueAt!;
    expect([d.getMonth(), d.getDate()]).toEqual([0, 20]);
    const n = parseQuickAdd("pay rent 15/2", ctx).dueAt!;
    expect([n.getMonth(), n.getDate()]).toEqual([1, 15]);
  });

  it("parses times without a date", () => {
    const r = parseQuickAdd("standup notes at 3pm", ctx);
    expect(r.dueHasTime).toBe(true);
    expect(r.dueAt?.getHours()).toBe(15);
    expect(parseQuickAdd("lunch noon", ctx).dueAt?.getHours()).toBe(12);
  });

  it("parses priority variants and estimates", () => {
    expect(parseQuickAdd("a !h", ctx).priority).toBe("high");
    expect(parseQuickAdd("a !med", ctx).priority).toBe("medium");
    expect(parseQuickAdd("a !low", ctx).priority).toBe("low");
    expect(parseQuickAdd("fix the build urgent", ctx).priority).toBe("high");
    expect(parseQuickAdd("write 1h", ctx).estimateMin).toBe(60);
    expect(parseQuickAdd("write 1.5h", ctx).estimateMin).toBe(90);
  });

  it("links workspaces and goals", () => {
    const r = parseQuickAdd("ship notes #lumid-ai @evo", ctx);
    expect(r.workspaceId).toBe("ai");
    expect(r.goalId).toBe("evo");
    expect(r.title).toBe("ship notes");
  });

  it("returns token ranges for highlighting", () => {
    const r = parseQuickAdd("do it !high", ctx);
    expect(r.tokens).toEqual([{ start: 6, end: 11, kind: "priority", text: "!high" }]);
  });

  it("leaves plain text alone", () => {
    const r = parseQuickAdd("just a plain title", ctx);
    expect(r.title).toBe("just a plain title");
    expect(r.dueAt).toBeUndefined();
  });
  it("a time range sets the start and the length", () => {
    const r = parseQuickAdd("send invoice 1pm-3pm today", ctx);
    expect(r.title).toBe("send invoice");
    expect(r.dueAt).toEqual(new Date(2026, 0, 13, 13, 0));
    expect(r.rangeMin).toBe(120);
    expect(parseQuickAdd("call 10:30am to 11am tmr", ctx).rangeMin).toBe(30);
    expect(parseQuickAdd("call 3pm", ctx).rangeMin).toBeUndefined();
  });
});
