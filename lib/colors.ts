import type { EventColor } from "./types";

/** Solid accent, tint and readable text colour per event colour (Figma: Calendar Event variants). */
export const EVENT_COLORS: Record<
  EventColor,
  { solid: string; tint: string; text: string; label: string }
> = {
  gray: { solid: "#8e8e93", tint: "#e5e5ea", text: "#48484a", label: "Gray" },
  violet: { solid: "#af52de", tint: "#f6eafc", text: "#8a2eb8", label: "Violet" },
  blue: { solid: "#007aff", tint: "#e5f0ff", text: "#0062cc", label: "Blue" },
  green: { solid: "#34c759", tint: "#e4f7e9", text: "#1e8e3e", label: "Green" },
  red: { solid: "#ff3b30", tint: "#ffe6e4", text: "#d92b21", label: "Red" },
  orange: { solid: "#ff9500", tint: "#fff1de", text: "#c77700", label: "Orange" },
};

/** Colour order in pickers and the calendar's group bar. */
export const COLOR_ORDER: EventColor[] = ["blue", "violet", "green", "orange", "red", "gray"];

/** Default meaning of each colour (matches how Liva's own blocks use them). */
export const DEFAULT_GROUPS: Record<EventColor, string> = {
  blue: "Meetings",
  violet: "Deep work",
  green: "Learning",
  orange: "Personal",
  red: "Content",
  gray: "Admin",
};

export const groupName = (c: EventColor, names?: Partial<Record<EventColor, string>>) =>
  names?.[c]?.trim() || DEFAULT_GROUPS[c];
