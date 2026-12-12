import type { MemoryKind, Goal, Workspace, UserSettings } from "../types";

/** How the profile panel groups memories. */
export const MEMORY_GROUPS: { kind: MemoryKind; title: string; hint: string }[] = [
  { kind: "fact", title: "Who I am", hint: "Work, studies, people, life" },
  { kind: "strength", title: "Good habits", hint: "What already works for you" },
  { kind: "struggle", title: "What I struggle with", hint: "Procrastination, overcommitting…" },
  { kind: "preference", title: "How I like to work", hint: "Times, rules, never-do's" },
  { kind: "pattern", title: "Patterns Coach noticed", hint: "Learned from your week" },
];

/**
 * A starting "About me" built only from what's already in Liva (name, role, workspaces, goals).
 * The user edits it; nothing here is guessed.
 */
export function draftAbout(s: UserSettings, workspaces: Workspace[], goals: Goal[]) {
  const lines = [`I'm ${s.name}${s.role ? `, ${s.role}` : ""}.`];
  const ws = workspaces.filter((w) => w.name !== "Personal").map((w) => w.name);
  if (ws.length) lines.push(`I split my time between ${ws.join(", ")}.`);
  if (goals.length)
    lines.push(`Right now I'm working towards: ${goals.map((g) => g.title).join("; ")}.`);
  lines.push(
    `My day runs ${s.workStart}–${s.shutdownTime}.`,
    "",
    "What I'm like (edit this): when I'm at my best… what I tend to put off… what helps me get started…",
  );
  return lines.join("\n");
}

export const GET_TO_KNOW_ME =
  "Get to know me. Interview me one question at a time so you can coach me well, and save what you learn.";
