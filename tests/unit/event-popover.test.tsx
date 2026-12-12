import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

import { EventPopover } from "@/components/calendar/event-popover";
import { useStore } from "@/lib/store";

afterEach(cleanup);
let id = "";
beforeEach(() => {
  act(() => {
    useStore.getState().startFresh();
    useStore.setState({ events: [], ready: true });
    id = useStore.getState().addEvent({
      title: "New event",
      start: new Date(2026, 11, 14, 10).toISOString(),
      end: new Date(2026, 11, 14, 11).toISOString(),
      color: "blue",
    }).id;
  });
});
const ev = () => useStore.getState().events.find((e) => e.id === id)!;
const open = () =>
  render(<EventPopover eventId={id} anchor={new DOMRect(0, 0, 10, 10)} onClose={() => {}} />);

test("a new event opens with its name ready to type over, saved on Enter", () => {
  open();
  const name = screen.getByLabelText("Event name") as HTMLInputElement;
  expect(document.activeElement).toBe(name);
  fireEvent.change(name, { target: { value: "Call with Irshad" } });
  fireEvent.keyDown(name, { key: "Enter" });
  expect(ev().title).toBe("Call with Irshad");
});

test("Escape and empty names don't change the event", () => {
  open();
  const name = screen.getByLabelText("Event name") as HTMLInputElement;
  fireEvent.change(name, { target: { value: "oops" } });
  fireEvent.keyDown(name, { key: "Escape" });
  fireEvent.change(name, { target: { value: "   " } });
  fireEvent.blur(name);
  expect(ev().title).toBe("New event");
});

test("picking a colour puts the event in that group", () => {
  open();
  fireEvent.click(screen.getByRole("radio", { name: "Deep work" }));
  expect(ev().color).toBe("violet");
  expect(screen.getByRole("radio", { name: "Deep work" }).getAttribute("aria-checked")).toBe(
    "true",
  );
});

test("renamed groups show your names", () => {
  act(() => useStore.getState().updateSettings({ eventGroups: { red: "Shoots" } }));
  open();
  expect(screen.getByRole("radio", { name: "Shoots" })).toBeTruthy();
});
