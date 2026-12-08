"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Icon } from "@/components/icons";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MiniMonth } from "@/components/ui/date-picker";
import { TaskCheckbox, Skeleton } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { format } from "@/lib/dates";
import { useNow, useWorkspaceTasks } from "@/lib/hooks";
import { decisionGroup, type DecisionGroup } from "@/lib/rollover";
import { useStore } from "@/lib/store";
import type { Task } from "@/lib/types";
import { TASK_DRAG_TYPE } from "@/components/calendar/week-grid";
import { addDays, startOfDay } from "date-fns";

const GROUPS: { key: DecisionGroup; label: string; hint?: string }[] = [
  { key: "yesterday", label: "From yesterday" },
  { key: "week", label: "Earlier this week" },
  { key: "older", label: "Older than a week", hint: "Coach suggests: decide or drop" },
];

export function useDecisionTasks() {
  const tasks = useWorkspaceTasks();
  return useMemo(() => tasks.filter((t) => t.needsDecision && t.status !== "done"), [tasks]);
}

/** "Needs a decision" panel (Today right rail). Compact rows with Today / Pick date. */
export function DecisionPanel() {
  const now = useNow();
  const ready = useStore((s) => s.ready);
  const items = useDecisionTasks();
  const decide = useStore((s) => s.decide);
  const toggleDone = useStore((s) => s.toggleDone);
  const grouped = GROUPS.map((g) => ({
    ...g,
    items: items.filter((t) => decisionGroup(t, now) === g.key),
  })).filter((g) => g.items.length);
  const dateFor = (g: DecisionGroup) => {
    const base = startOfDay(now);
    return g === "yesterday"
      ? format(addDays(base, -1), "EEE, MMM d")
      : g === "week"
        ? `${format(addDays(base, -6), "MMM d")} – ${format(addDays(base, -2), "d")}`
        : "";
  };
  return (
    <section
      aria-label="Needs a decision"
      className="rounded-2xl border border-line bg-surface p-6"
    >
      <header className="flex items-baseline justify-between gap-2">
        <h2 className="text-section">Needs a decision</h2>
        <span className="text-caption text-fg-tertiary">
          Drag to calendar · or tap Today{" "}
          {items.length > 0 && (
            <Link href="/today/unfinished" className="ml-1 font-medium text-link">
              See all {items.length} ›
            </Link>
          )}
        </span>
      </header>
      {!ready ? (
        <div className="mt-4 flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="px-4 py-12 text-center">
          <p className="text-label font-medium text-green">All caught up ✓</p>
          <p className="mx-auto mt-2 max-w-[240px] text-caption text-fg-secondary">
            Unfinished tasks roll here at shutdown so nothing gets lost.
          </p>
        </div>
      ) : (
        grouped.map((g) => (
          <div key={g.key} className="mt-4">
            <div className="mb-2 flex items-baseline gap-2">
              <h3 className="text-section">{g.label}</h3>
              <span className="text-caption text-fg-tertiary">{g.hint ?? dateFor(g.key)}</span>
            </div>
            <div className="divide-y divide-line rounded-xl border border-line">
              {g.items.map((t) => (
                <DecisionRow
                  key={t.id}
                  t={t}
                  onToday={() => decide(t.id, "today")}
                  onDone={() => toggleDone(t.id)}
                  onDate={(d) => decide(t.id, "today", d)}
                />
              ))}
            </div>
          </div>
        ))
      )}
    </section>
  );
}

function DecisionRow({
  t,
  onToday,
  onDone,
  onDate,
}: {
  t: Task;
  onToday: () => void;
  onDone: () => void;
  onDate: (d: Date) => void;
}) {
  const ws = useStore((s) => s.workspaces.find((w) => w.id === t.workspaceId));
  return (
    <div
      draggable
      onDragStart={(e) => e.dataTransfer.setData(TASK_DRAG_TYPE, t.id)}
      className="group flex items-center gap-2.5 px-3 py-3"
      data-testid="decision-row"
    >
      <Icon name="more" size={12} className="rotate-90 text-line-checkbox" />
      <TaskCheckbox checked={false} label={`Complete ${t.title}`} onChange={onDone} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-label font-medium">{t.title}</div>
        <div className="truncate text-caption text-fg-tertiary">
          {t.projectLabel ?? ws?.name} · {t.estimateMin}m ·{" "}
          <span className={cn(t.rolledCount >= 3 && "font-medium text-red")}>
            Rolled {t.rolledCount}×
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={onToday}
        className="inline-flex h-7 items-center gap-1 rounded-md bg-blue-tint px-2 text-caption font-medium text-blue"
      >
        <Icon name="calendar" size={12} /> Today
      </button>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-line px-2 text-caption font-medium hover:bg-subtle"
          >
            <Icon name="calendar" size={12} /> Pick date
          </button>
        </PopoverTrigger>
        <PopoverContent>
          <PopoverClose asChild>
            <div>
              <MiniMonth onSelect={onDate} />
            </div>
          </PopoverClose>
        </PopoverContent>
      </Popover>
    </div>
  );
}
