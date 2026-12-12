import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { QuickAdd } from "@/components/tasks/quick-add";
import { useStore } from "@/lib/store";

afterEach(cleanup);
beforeEach(() => {
  useStore.getState().startFresh();
  useStore.getState().updateTodoSettings({ defaultFilter: "week" });
});

const type = (v: string) =>
  fireEvent.change(screen.getByLabelText("New task"), { target: { value: v } });

test("priority, workspace and estimate open as dropdowns and apply the choice", () => {
  render(<QuickAdd onClose={() => {}} />);
  type("Write proposal");

  fireEvent.click(screen.getByRole("button", { name: "Priority" }));
  fireEvent.click(screen.getByRole("menuitemradio", { name: /High/ }));

  const second = useStore.getState().workspaces[1];
  fireEvent.click(screen.getByRole("button", { name: "Workspace" }));
  fireEvent.click(screen.getByRole("menuitemradio", { name: second.name }));

  fireEvent.click(screen.getByRole("button", { name: "Estimate" }));
  fireEvent.click(screen.getByRole("menuitemradio", { name: "1h" }));

  fireEvent.click(screen.getByRole("button", { name: /Add task/ }));
  const t = useStore.getState().tasks[0];
  expect(t).toMatchObject({
    title: "Write proposal",
    priority: "high",
    workspaceId: second.id,
    estimateMin: 60,
  });
});

test("an undated task goes to the Inbox and keeps the current view (undated tasks always show)", () => {
  render(<QuickAdd onClose={() => {}} />);
  type("Call the bank");
  fireEvent.keyDown(screen.getByLabelText("New task"), { key: "Enter" });
  expect(useStore.getState().tasks[0]).toMatchObject({ title: "Call the bank", bucket: "inbox" });
  expect(useStore.getState().settings.todo.defaultFilter).toBe("week");
});

test("the date menu sets Tomorrow with a time", () => {
  render(<QuickAdd onClose={() => {}} />);
  type("Gym");
  fireEvent.click(screen.getByRole("button", { name: "Due date" }));
  fireEvent.change(screen.getByLabelText("Due time"), { target: { value: "15:30" } });
  fireEvent.click(screen.getByRole("menuitemradio", { name: /Tomorrow/ }));
  fireEvent.click(screen.getByRole("button", { name: /Add task/ }));
  const t = useStore.getState().tasks[0];
  expect(t.bucket).toBe("scheduled");
  expect(t.dueAt).toBeDefined();
  const d = new Date(t.dueAt!);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  expect(d.getDate()).toBe(tomorrow.getDate());
  expect([d.getHours(), d.getMinutes(), t.dueHasTime]).toEqual([15, 30, true]);
});

test("a task dated after this week widens the saved view to All", () => {
  render(<QuickAdd onClose={() => {}} />);
  type("Visa renewal");
  fireEvent.click(screen.getByRole("button", { name: "Due date" }));
  fireEvent.click(screen.getByRole("menuitemradio", { name: /Next week/ }));
  fireEvent.click(screen.getByRole("button", { name: /Add task/ }));
  expect(useStore.getState().settings.todo.defaultFilter).toBe("all");
});

test("a task with a time range is blocked on the calendar for that whole range by default", () => {
  render(<QuickAdd onClose={() => {}} />);
  type("send invoice 1pm-3pm tomorrow");
  fireEvent.click(screen.getByRole("button", { name: /Add task/ }));
  const t = useStore.getState().tasks[0];
  const blocks = useStore.getState().events.filter((e) => e.taskId === t.id);
  expect(t.estimateMin).toBe(120);
  expect(blocks).toHaveLength(1);
  expect(new Date(blocks[0].start).getHours()).toBe(13);
  expect(new Date(blocks[0].end).getHours()).toBe(15);
});

test("turning Block on calendar off adds the task without a block", () => {
  render(<QuickAdd onClose={() => {}} />);
  type("review deck 4pm tomorrow");
  fireEvent.click(screen.getByRole("switch", { name: "Block on calendar" }));
  fireEvent.click(screen.getByRole("button", { name: /Add task/ }));
  const t = useStore.getState().tasks[0];
  expect(useStore.getState().events.some((e) => e.taskId === t.id)).toBe(false);
});

test("auto-block setting and the switch don't create two blocks", () => {
  useStore.getState().updateTodoSettings({ autoBlockToday: true });
  render(<QuickAdd onClose={() => {}} />);
  type("standup 9am tomorrow");
  fireEvent.click(screen.getByRole("button", { name: /Add task/ }));
  const t = useStore.getState().tasks[0];
  expect(useStore.getState().events.filter((e) => e.taskId === t.id)).toHaveLength(1);
});
