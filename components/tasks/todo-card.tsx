"use client";

import { endOfDay, endOfWeek, format, startOfDay } from "date-fns";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { Button, IconButton } from "@/components/ui/button";
import { Segmented, Skeleton } from "@/components/ui/controls";
import { dt } from "@/lib/dates";
import { useNow, useWorkspaceTasks } from "@/lib/hooks";
import { priorityRank, useStore } from "@/lib/store";
import type { Task } from "@/lib/types";
import { QuickAdd } from "./quick-add";
import { TaskRow, type Columns } from "./task-row";
import { TodoSettings } from "./todo-settings";

type Filter = "today" | "week" | "all";

export function TodoCard() {
  const now = useNow();
  const ready = useStore((s) => s.ready);
  const tasks = useWorkspaceTasks();
  const todo = useStore((s) => s.settings.todo);
  const update = useStore((s) => s.updateTodoSettings);
  const workspaces = useStore((s) => s.workspaces);
  const [filter, setFilter] = useState<Filter>(todo.defaultFilter);
  const [adding, setAdding] = useState(false);
  const columns: Columns = {
    date: todo.show.date,
    priority: todo.show.priority,
    status: todo.show.status,
  };

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const { groups, open, completed } = useMemo(() => {
    const eod = endOfDay(now);
    const eow = endOfWeek(now, { weekStartsOn: 1 });
    const live = tasks.filter((t) => !t.needsDecision && t.bucket !== "someday");
    const openTasks = live.filter((t) => t.status !== "done");
    const doneTasks = live.filter(
      (t) =>
        t.status === "done" &&
        t.completedAt &&
        dt(t.completedAt) >= startOfDay(new Date(now.getTime() - 6 * 864e5)),
    );
    const inFilter = (t: Task) => {
      if (filter === "all") return t.bucket === "scheduled" || t.bucket === "inbox";
      if (t.bucket !== "scheduled" || !t.dueAt) return false;
      return dt(t.dueAt) <= (filter === "today" ? eod : eow);
    };
    const visible = openTasks.filter(inFilter);
    const sorters: Record<string, (a: Task, b: Task) => number> = {
      due: (a, b) =>
        (a.dueAt ? dt(a.dueAt).getTime() : Infinity) -
          (b.dueAt ? dt(b.dueAt).getTime() : Infinity) ||
        priorityRank[a.priority] - priorityRank[b.priority],
      priority: (a, b) =>
        priorityRank[a.priority] - priorityRank[b.priority] ||
        (a.dueAt ? dt(a.dueAt).getTime() : Infinity) - (b.dueAt ? dt(b.dueAt).getTime() : Infinity),
      manual: (a, b) => a.sortOrder - b.sortOrder,
    };
    visible.sort(sorters[todo.sortBy]);
    const map = new Map<string, { key: string; label: string; sub?: string; items: Task[] }>();
    const put = (key: string, label: string, t: Task, sub?: string) => {
      if (!map.has(key)) map.set(key, { key, label, sub, items: [] });
      map.get(key)!.items.push(t);
    };
    for (const t of visible) {
      if (todo.groupBy === "workspace")
        put(t.workspaceId, workspaces.find((w) => w.id === t.workspaceId)?.name ?? "Other", t);
      else if (todo.groupBy === "priority")
        put(
          t.priority,
          t.priority === "none"
            ? "No priority"
            : `${t.priority[0].toUpperCase()}${t.priority.slice(1)} priority`,
          t,
        );
      else if (!t.dueAt) put("none", t.bucket === "inbox" ? "Inbox" : "No date", t);
      else if (dt(t.dueAt) <= eod) put("today", "Today", t, format(now, "EEE, MMM d"));
      else if (dt(t.dueAt) <= eow) put("week", "This week", t);
      else put("later", "Later", t);
    }
    const order = ["today", "week", "later", "none"];
    const groups = [...map.values()].sort((a, b) =>
      todo.groupBy === "due" ? order.indexOf(a.key) - order.indexOf(b.key) : 0,
    );
    return { groups, open: visible.length, completed: doneTasks };
  }, [tasks, filter, now, todo.groupBy, todo.sortBy, workspaces]);

  return (
    <section aria-label="To-Do" className="rounded-2xl border border-line bg-surface p-6 pb-4">
      <header className="flex items-center gap-3">
        <h2 className="text-[20px] font-bold tracking-[-0.2px]">To-Do</h2>
        <span className="rounded-full bg-subtle px-2 py-0.5 text-label-sm text-fg-secondary">
          {open} open
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Segmented
            label="Filter"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "today", label: "Today" },
              { value: "week", label: "This week" },
              { value: "all", label: "All" },
            ]}
          />
          <TodoSettings>
            <IconButton
              aria-label="To-Do settings"
              className="size-10 rounded-full border border-line"
            >
              <Icon name="settings" size={18} />
            </IconButton>
          </TodoSettings>
          <Button variant="primary" onClick={() => setAdding(true)} className="rounded-xl">
            <Icon name="plus" size={16} /> Add task
          </Button>
        </div>
      </header>

      {adding && (
        <div className="mt-4">
          <QuickAdd onClose={() => setAdding(false)} />
        </div>
      )}

      <div className="mt-4 border-t border-line">
        {columns && (
          <div
            className="grid gap-3 px-2 py-2.5 text-eyebrow text-fg-tertiary"
            style={{
              gridTemplateColumns: `[handle]8px [check]18px [title]minmax(0,1fr) ${columns.date ? "150px" : ""} ${columns.priority ? "118px" : ""} ${columns.status ? "128px" : ""} 68px`,
            }}
          >
            <span />
            <span />
            <span>TASK</span>
            {columns.date && <span>DUE</span>}
            {columns.priority && <span>PRIORITY</span>}
            {columns.status && <span>STATUS</span>}
            <span />
          </div>
        )}
        {!ready ? (
          <div className="flex flex-col gap-2 py-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[52px]" />
            ))}
          </div>
        ) : open === 0 ? (
          <EmptyState onAdd={() => setAdding(true)} />
        ) : (
          groups.map((g) => (
            <div key={g.key} className="mb-1">
              <div className="flex items-baseline gap-2 px-2 pt-3 pb-1">
                <span className="text-eyebrow text-fg">{g.label}</span>
                {g.sub && <span className="text-caption text-fg-tertiary">{g.sub}</span>}
              </div>
              {g.items.map((t) => (
                <TaskRow key={t.id} task={t} now={now} columns={columns} />
              ))}
            </div>
          ))
        )}
        {ready && completed.length > 0 && (
          <div className="mt-1 px-2 pt-2">
            <button
              type="button"
              onClick={() => update({ show: { ...todo.show, completed: !todo.show.completed } })}
              className="flex items-center gap-1.5 text-caption text-fg-secondary hover:text-fg"
            >
              <Icon name="check" size={13} /> {completed.length} completed this week ·{" "}
              {todo.show.completed ? "Hide" : "Show"}
            </button>
            {todo.show.completed &&
              completed.map((t) => <TaskRow key={t.id} task={t} now={now} columns={columns} />)}
          </div>
        )}
      </div>
    </section>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  const send = useStore((s) => s.sendCoachMessage);
  const newThread = useStore((s) => s.newThread);
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-blue-tint text-blue">
        <Icon name="check" size={20} />
      </span>
      <h3 className="mt-4 text-section">Your list is clear</h3>
      <p className="mt-2 max-w-[360px] text-label text-fg-secondary">
        Add what&apos;s on your mind, or let Coach turn your goals into today&apos;s plan.
      </p>
      <div className="mt-5 flex gap-2">
        <Button variant="inverse" pill onClick={onAdd}>
          Add task
        </Button>
        <PlanWithCoach send={send} newThread={newThread} />
      </div>
      <p className="mt-4 text-caption text-fg-tertiary">
        Tip: press N anywhere to quick-add · type “tomorrow 3pm !high”
      </p>
    </div>
  );
}

function PlanWithCoach({
  send,
  newThread,
}: {
  send: (id: string, t: string) => void;
  newThread: (t?: string) => { id: string };
}) {
  const router = useRouter();
  return (
    <Button
      pill
      onClick={() => {
        const th = newThread("Plan my day");
        send(th.id, "Plan my day");
        router.push(`/coach?thread=${th.id}`);
      }}
    >
      Plan my day with Coach
    </Button>
  );
}
