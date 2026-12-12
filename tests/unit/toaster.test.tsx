import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { Toaster } from "@/components/shell/toaster";
import { useStore } from "@/lib/store";

afterEach(cleanup);
beforeEach(() => useStore.setState({ toasts: [] }));

test("shows at most 3 toasts, newest kept", () => {
  render(<Toaster />);
  act(() => {
    for (let i = 1; i <= 6; i++) useStore.getState().toast(`Toast ${i}`);
  });
  expect(screen.getAllByRole("status")).toHaveLength(3);
  expect(screen.queryByText("Toast 3")).toBeNull();
  expect(screen.getByText("Toast 6")).toBeTruthy();
});

test("the close button dismisses a toast without undoing", () => {
  let undone = false;
  render(<Toaster />);
  act(() => useStore.getState().toast("Completed task", () => (undone = true)));
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
  expect(screen.queryByText("Completed task")).toBeNull();
  expect(undone).toBe(false);
});
