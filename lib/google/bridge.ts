import type { CalendarEvent } from "../types";

/**
 * The store calls these on explicit user actions only. Google is only ever written to when
 * you create or delete an event yourself — never because events appeared or vanished in
 * bulk (sign-out, sample data, "Start fresh", a database load), which keeps Google safe.
 */
export const googleBridge: {
  /** an event the user just made (or brought back with Undo) */
  onCreate: (e: CalendarEvent) => void;
  onDelete: (e: CalendarEvent) => void;
} = {
  onCreate: () => {},
  onDelete: () => {},
};
