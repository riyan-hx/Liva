import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import HistoryPage from "@/app/(app)/today/completed/page";
import { useStore } from "@/lib/store";

afterEach(cleanup);

test("History lists finished tasks, searches, reopens and deletes with undo", () => {
  act(() => {
    useStore.getState().startFresh();
    useStore.setState({ ready: true, workspaceFilter: "all" });
    for (const title of ["Send invoice", "Book flights"]) {
      const t = useStore.getState().addTask({ title });
      useStore.getState().setStatus(t.id, "done");
    }
  });
  render(<HistoryPage />);
  expect(screen.getByRole("heading", { name: "History" })).toBeTruthy();
  expect(screen.getByText("Send invoice")).toBeTruthy();

  fireEvent.change(screen.getByLabelText("Search finished tasks"), { target: { value: "flight" } });
  expect(screen.queryByText("Send invoice")).toBeNull();
  expect(screen.getByText("Book flights")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Reopen “Book flights”" }));
  expect(useStore.getState().tasks.find((t) => t.title === "Book flights")!.status).toBe(
    "not_started",
  );

  fireEvent.change(screen.getByLabelText("Search finished tasks"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(useStore.getState().tasks.some((t) => t.title === "Send invoice")).toBe(false);
  act(() => useStore.getState().toasts.at(-1)!.undo!());
  expect(useStore.getState().tasks.find((t) => t.title === "Send invoice")!.status).toBe("done");
});
