"use client";

import { useEffect, useMemo, useState } from "react";
import { useStore } from "./store";

/** A `now` that ticks every `ms` (default 30 s) so time-dependent UI stays fresh. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** Tasks filtered by the active workspace. */
export function useWorkspaceTasks() {
  const tasks = useStore((s) => s.tasks);
  const ws = useStore((s) => s.workspaceFilter);
  return useMemo(
    () => (ws === "all" ? tasks : tasks.filter((t) => t.workspaceId === ws)),
    [tasks, ws],
  );
}

export function useWorkspaceGoals() {
  const goals = useStore((s) => s.goals);
  const ws = useStore((s) => s.workspaceFilter);
  return useMemo(
    () => (ws === "all" ? goals : goals.filter((g) => g.workspaceId === ws)),
    [goals, ws],
  );
}
