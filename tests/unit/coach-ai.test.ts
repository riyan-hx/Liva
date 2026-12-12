import { act } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";
import { checkActions, localTime } from "@/lib/ai/actions";
import { coachBridge } from "@/lib/ai/bridge";
import { coachSnapshot } from "@/lib/ai/context";
import { useStore } from "@/lib/store";

const now = new Date(2026, 11, 14, 9, 0); // Mon 14 Dec 2026
let evId = "";
let taskId = "";

beforeEach(() => {
  coachBridge.ask = undefined;
  act(() => {
    useStore.getState().startFresh();
    useStore.setState({ events: [], tasks: [], memories: [], messages: [], ready: true });
    evId = useStore.getState().addEvent({
      title: "Evo deep work",
      start: new Date(2026, 11, 14, 10).toISOString(),
      end: new Date(2026, 11, 14, 12).toISOString(),
      color: "violet",
    }).id;
    taskId = useStore.getState().addTask({ title: "Write Evo changelog", estimateMin: 45 }).id;
  });
});

describe("checkActions", () => {
  test("keeps valid changes and drops unknown ids, read-only events and bad times", () => {
    act(() =>
      useStore.getState().addEvent({
        title: "Client call",
        start: new Date(2026, 11, 15, 10).toISOString(),
        end: new Date(2026, 11, 15, 11).toISOString(),
        color: "blue",
        google: { calendarId: "x", eventId: "y", readOnly: true },
      }),
    );
    const s = useStore.getState();
    const ro = s.events.find((e) => e.google)!.id;
    const out = checkActions(
      [
        { type: "event.update", id: evId, start: "2026-12-14T14:00" },
        { type: "event.update", id: ro, start: "2026-12-15T15:00" },
        { type: "event.delete", id: "nope" },
        { type: "event.create", title: "Bad", start: "2026-12-14T15:00", end: "2026-12-14T14:00" },
        { type: "task.update", id: taskId, status: "done" },
        { type: "memory.add", text: "Puts off admin until Friday", memoryKind: "struggle" },
        { type: "memory.add", text: "Puts off admin until Friday", memoryKind: "struggle" },
      ],
      s,
      now,
    );
    expect(out.actions.map((a) => a.type)).toEqual(["event.update", "task.update", "memory.add"]);
    // moving keeps the 2-hour length
    const mv = out.actions[0] as { start: string; end: string };
    expect(new Date(mv.end).getHours()).toBe(16);
    expect(out.labels[1]).toContain("mark done");
    expect(out.dropped.length).toBe(3);
  });

  test("local times are read as wall clock and far-off dates are refused", () => {
    expect(new Date(localTime("2026-12-14T09:30", now)!).getHours()).toBe(9);
    expect(localTime("2031-01-01T09:00", now)).toBeUndefined();
    expect(localTime("tomorrow", now)).toBeUndefined();
  });
});

test("applyPlan changes events, tasks and memory together; undoPlan restores exactly", () => {
  const s = useStore.getState();
  const { actions, labels } = checkActions(
    [
      { type: "event.update", id: evId, start: "2026-12-14T14:00" },
      {
        type: "event.create",
        title: "Changelog",
        start: "2026-12-14T16:00",
        end: "2026-12-14T16:45",
        taskId,
      },
      { type: "task.create", title: "Book dentist", dueAt: "2026-12-16" },
      { type: "memory.add", text: "Best focus 9–11 AM", memoryKind: "preference" },
    ],
    s,
    now,
  );
  act(() => {
    useStore.setState({
      messages: [
        {
          id: "m1",
          threadId: "t",
          role: "coach",
          text: "",
          createdAt: now.toISOString(),
          plan: { actions, labels, status: "pending" },
        },
      ],
    });
  });
  const before = useStore.getState();
  act(() => void useStore.getState().applyPlan("m1"));
  let st = useStore.getState();
  expect(new Date(st.events.find((e) => e.id === evId)!.start).getHours()).toBe(14);
  const block = st.events.find((e) => e.taskId === taskId)!;
  expect(block.kind).toBe("task_block");
  expect(st.tasks.find((t) => t.id === taskId)!.timeBlockId).toBe(block.id);
  expect(st.tasks.some((t) => t.title === "Book dentist")).toBe(true);
  expect(st.memories[0]).toMatchObject({ text: "Best focus 9–11 AM", kind: "preference" });

  act(() => useStore.getState().undoPlan("m1"));
  st = useStore.getState();
  expect(st.events).toEqual(expect.arrayContaining(before.events));
  expect(st.events).toHaveLength(before.events.length);
  expect(st.tasks.map((t) => t.id).sort()).toEqual(before.tasks.map((t) => t.id).sort());
  expect(st.tasks.find((t) => t.id === taskId)!.timeBlockId).toBeUndefined();
  expect(st.memories).toHaveLength(0);
  expect(st.messages[0].plan!.status).toBe("undone");
});

describe("AI replies", () => {
  const ask = (actions: Parameters<typeof checkActions>[0]) => {
    coachBridge.ask = async () => {
      const { actions: a, labels } = checkActions(actions, useStore.getState(), now);
      return { text: "Here's the plan", plan: { actions: a, labels, status: "pending" } };
    };
  };
  const lastCoach = () =>
    useStore
      .getState()
      .messages.filter((m) => m.role === "coach")
      .at(-1)!;

  test("shows Thinking, then the reply; changes wait for review when not allowed to act", async () => {
    act(() =>
      useStore.getState().updateSettings({
        coach: { ...useStore.getState().settings.coach, actWithoutAsking: false },
      }),
    );
    ask([{ type: "event.update", id: evId, start: "2026-12-14T15:00" }]);
    const th = useStore.getState().newThread();
    act(() => useStore.getState().sendCoachMessage(th.id, "move my deep work to 3"));
    expect(lastCoach().pending).toBe(true);
    await act(async () => {});
    expect(lastCoach()).toMatchObject({ pending: false, text: "Here's the plan" });
    expect(lastCoach().plan!.status).toBe("pending");
    expect(new Date(useStore.getState().events.find((e) => e.id === evId)!.start).getHours()).toBe(
      10,
    );
  });

  test("with 'act without asking' changes apply at once, but deletes still wait", async () => {
    act(() =>
      useStore.getState().updateSettings({
        coach: { ...useStore.getState().settings.coach, actWithoutAsking: true },
      }),
    );
    ask([{ type: "event.update", id: evId, start: "2026-12-14T15:00" }]);
    const th = useStore.getState().newThread();
    act(() => useStore.getState().sendCoachMessage(th.id, "move it"));
    await act(async () => {});
    expect(lastCoach().plan!.status).toBe("applied");

    ask([{ type: "task.delete", id: taskId }]);
    act(() => useStore.getState().sendCoachMessage(th.id, "delete the changelog task"));
    await act(async () => {});
    expect(lastCoach().plan!.status).toBe("pending");
    expect(useStore.getState().tasks.some((t) => t.id === taskId)).toBe(true);
  });

  test("memory-only replies are saved quietly when learning is on", async () => {
    ask([{ type: "memory.add", text: "Procrastinates on emails", memoryKind: "struggle" }]);
    act(() =>
      useStore.getState().updateSettings({
        coach: { ...useStore.getState().settings.coach, actWithoutAsking: false, remember: true },
      }),
    );
    const th = useStore.getState().newThread();
    act(() => useStore.getState().sendCoachMessage(th.id, "I always put off emails"));
    await act(async () => {});
    expect(useStore.getState().memories[0]).toMatchObject({ kind: "struggle" });
  });

  test("if Gemini fails the basic coach answers instead", async () => {
    coachBridge.ask = async () => null;
    const th = useStore.getState().newThread();
    act(() => useStore.getState().sendCoachMessage(th.id, "What's slipping?"));
    await act(async () => {});
    expect(lastCoach().pending).toBe(false);
    expect(lastCoach().text.length).toBeGreaterThan(0);
  });
});

test("the snapshot includes profile, memory, calendar ids and tasks", () => {
  act(() => {
    useStore.getState().updateSettings({ about: "Final-year student running two startups." });
    useStore.getState().addMemory("Procrastinates on admin", "struggle");
  });
  const snap = coachSnapshot(useStore.getState(), now);
  expect(snap).toContain("Final-year student running two startups.");
  expect(snap).toContain("Procrastinates on admin");
  expect(snap).toContain(evId);
  expect(snap).toContain(`${taskId} | Write Evo changelog`);
});

test("the Coach's built-in knowledge loads once and never overwrites your edits", () => {
  act(() => {
    useStore.getState().updateSettings({ about: undefined, coachDefaults: undefined });
    useStore.setState({ memories: [] });
    useStore.getState().ensureCoachDefaults();
  });
  let s = useStore.getState();
  expect(s.settings.about).toContain("LUMID AI");
  expect(s.memories.some((m) => m.kind === "struggle" && /procrastinat/i.test(m.text))).toBe(true);
  const count = s.memories.length;

  // edits and deletions stay: running again adds nothing
  act(() => {
    useStore.getState().updateSettings({ about: "My own words" });
    useStore.getState().deleteMemory(s.memories[0].id);
    useStore.getState().ensureCoachDefaults();
  });
  s = useStore.getState();
  expect(s.settings.about).toBe("My own words");
  expect(s.memories).toHaveLength(count - 1);
});

test("an upgrade adds only the new items and keeps deleted ones deleted", () => {
  act(() => {
    useStore.setState({ memories: [] });
    useStore.getState().updateSettings({ about: undefined, coachDefaults: 1 });
    useStore.getState().ensureCoachDefaults();
  });
  const s = useStore.getState();
  expect(s.memories.some((m) => /Procrastinates/.test(m.text))).toBe(false); // a v1 item: not re-added
  expect(s.memories.some((m) => /DaVinci Resolve/.test(m.text))).toBe(true); // a v2 item
  expect(s.settings.about).toContain("@lumid.studio");
});
