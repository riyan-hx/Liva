import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { addDays } from "date-fns";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

import { TodoCard } from "@/components/tasks/todo-card";
import { useStore } from "@/lib/store";

afterEach(cleanup);
beforeEach(() => {
  act(() => {
    useStore.getState().startFresh();
    useStore.setState({ ready: true, workspaceFilter: "all" });
    useStore.getState().updateTodoSettings({ defaultFilter: "week" });
  });
});

test("undated Inbox tasks show in This week, and still show after a remount (refresh)", () => {
  act(() => {
    useStore.getState().addTask({ title: "Undated inbox task", bucket: "inbox" });
    useStore.getState().addTask({ title: "Old undated task" }); // pre-fix shape: scheduled, no date
  });
  const { unmount } = render(<TodoCard />);
  expect(screen.getByText("Undated inbox task")).toBeTruthy();
  expect(screen.getByText("Old undated task")).toBeTruthy();
  unmount();
  render(<TodoCard />);
  expect(screen.getByText("Undated inbox task")).toBeTruthy();
});

test("the chosen view is saved and survives a remount", () => {
  const { unmount } = render(<TodoCard />);
  fireEvent.click(screen.getByRole("radio", { name: "All" }));
  expect(useStore.getState().settings.todo.defaultFilter).toBe("all");
  unmount();
  render(<TodoCard />);
  expect(screen.getByRole("radio", { name: "All" }).getAttribute("aria-checked")).toBe("true");
});

test("tasks due after the current view are announced, not silently hidden", () => {
  act(() => {
    useStore
      .getState()
      .addTask({ title: "Next month thing", dueAt: addDays(new Date(), 30).toISOString() });
  });
  render(<TodoCard />);
  expect(screen.queryByText("Next month thing")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /1 more task due later/ }));
  expect(screen.getByText("Next month thing")).toBeTruthy();
});

test("completed tasks leave the list; a progress line links to History", () => {
  let id = "";
  act(() => {
    id = useStore.getState().addTask({ title: "Finish me" }).id;
    useStore.getState().addTask({ title: "Still open" });
  });
  render(<TodoCard />);
  act(() => useStore.getState().toggleDone(id));
  expect(screen.queryByText("Finish me")).toBeNull();
  expect(screen.getByText("Still open")).toBeTruthy();
  const link = screen.getByRole("link", { name: /1 done today/ });
  expect(link.getAttribute("href")).toBe("/today/completed");
});
