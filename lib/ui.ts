"use client";

import { endOfDay, endOfWeek } from "date-fns";
import { create } from "zustand";
import { useStore } from "./store";

export type TodoFilter = "today" | "week" | "all";

/** Ephemeral UI state (not persisted). */
interface UI {
  paletteOpen: boolean;
  quickAddOpen: boolean;
  setPalette: (v: boolean) => void;
  setQuickAdd: (v: boolean) => void;
}

export const useUI = create<UI>((set) => ({
  paletteOpen: false,
  quickAddOpen: false,
  setPalette: (paletteOpen) => set({ paletteOpen }),
  setQuickAdd: (quickAddOpen) => set({ quickAddOpen }),
}));

/** The To-Do view is saved in settings, so it survives reloads and syncs across devices. */
export function setTodoFilter(f: TodoFilter) {
  useStore.getState().updateTodoSettings({ defaultFilter: f });
}

/** Widens the To-Do view when a just-added task is dated beyond it (undated tasks always show). */
export function revealTask(dueAt: string | undefined) {
  if (!dueAt) return;
  const cur = useStore.getState().settings.todo.defaultFilter;
  if (cur === "all") return;
  const now = new Date();
  const due = new Date(dueAt);
  if (due > endOfWeek(now, { weekStartsOn: 1 })) setTodoFilter("all");
  else if (cur === "today" && due > endOfDay(now)) setTodoFilter("week");
}
