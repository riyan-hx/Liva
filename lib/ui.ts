"use client";

import { create } from "zustand";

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
