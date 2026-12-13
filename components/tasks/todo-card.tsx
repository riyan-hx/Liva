"use client";

import { endOfDay, endOfWeek, format } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { Button, IconButton } from "@/components/ui/button";
import { Segmented, Skeleton } from "@/components/ui/controls";
import { dt } from "@/lib/dates";
import { historyStats } from "@/lib/history";
import { useNow, useWorkspaceTasks } from "@/lib/hooks";
import { priorityRank, useStore } from "@/lib/store";
import type { Task } from "@/lib/types";
import { setTodoFilter } from "@/lib/ui";
import { QuickAdd } from "./quick-add";
import { rowGrid, TaskRow, type Columns } from "./task-row";
import { TodoSettings } from "./todo-settings";

type Filter = "today" | "week" | "all";

export function TodoCard() {
  const now = useNow();
  const ready = useStore((s) => s.ready);
  const tasks = useWorkspaceTasks();
  const todo = useStore((s) => s.settings.todo);
  const workspaces = useStore((s) => s.workspaces);
  const filter: Filter = todo.defaultFilter;
  const setFilter = setTodoFilter;
  const [adding, setAdding] = useState(false);
  // Drop the widest optional columns when the card is narrow, so task titles always keep room.
  const box = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const columns: Columns = {
    date: todo.show.date && width >= 470,
    priority: todo.show.priority && width >= 640,
    status: todo.show.status && width >= 770,
  };

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const { groups, open, hidden } = useMemo(() => {
    const eod = endOfDay(now);
    const eow = endOfWeek(now, { weekStartsOn: 1 });
    const live = tasks.filter((t) => !t.needsDecision && t.bucket !== "someday");
    const openTasks = live.filter((t) => t.status !== "done");
    // Undated tasks (Inbox) show in every view so nothing you add ever looks lost.
    const inFilter = (t: Task) => {
      if (!t.dueAt || filter === "all") return true;
      return dt(t.dueAt) <= (filter === "today" ? eod : eow);
    };
    const visible = openTasks.filter(inFilter);
    const hidden = openTasks.length - visible.length;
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
    return { groups, open: visible.length, hidden };
  }, [tasks, filter, now, todo.groupBy, todo.sortBy, workspaces]);

  const stats = useMemo(() => historyStats(tasks, now, 1), [tasks, now]);

  return (
    <section
      ref={box}
      aria-label="To-Do"
      className="flex flex-col gap-0.5 rounded-[20px] border border-line bg-surface px-4 pt-[18px] pb-3.5 shadow-card"
    >
      <header className="flex flex-wrap items-center gap-2.5 px-2 pb-2">
        <div className="flex flex-1 items-center gap-2 max-sm:basis-full">
          <h2 className="text-[17px] leading-[1.4] font-bold whitespace-nowrap">To-Do</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[12px] leading-[1.4] font-medium text-fg-secondary">
            {open} open
          </span>
        </div>
        <div className="contents">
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
              className="size-[30px] rounded-lg border border-line p-1.5"
            >
              <Icon name="settings" size={16} />
            </IconButton>
          </TodoSettings>
          <Button
            variant="primary"
            pill
            onClick={() => setAdding(true)}
            className="h-auto gap-1.5 px-3 py-[7px] text-[13px] leading-[1.4]"
          >
            <Icon name="plus" size={14} /> <span className="max-sm:sr-only">Add task</span>
          </Button>
        </div>
      </header>

      {adding && (
        <div className="mt-4">
          <QuickAdd onClose={() => setAdding(false)} />
        </div>
      )}

      <div>
        {columns && (
          <div
            className="grid items-center gap-3 border-b border-line px-2 pt-1 pb-1.5 text-[11px] leading-[1.4] font-medium tracking-[0.44px] text-fg-tertiary uppercase"
            style={{
              gridTemplateColumns: rowGrid(columns),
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
            <div key={g.key}>
              <div className="flex items-center gap-2 px-2 pt-2 pb-0.5 text-[11px] leading-[1.4]">
                <span className="font-bold tracking-[0.44px] text-fg-secondary uppercase">
                  {g.label}
                </span>
                {g.sub && <span className="text-fg-tertiary">{g.sub}</span>}
              </div>
              {g.items.map((t) => (
                <TaskRow key={t.id} task={t} now={now} columns={columns} />
              ))}
            </div>
          ))
        )}
        {ready && hidden > 0 && (
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="mx-2 mt-2 flex items-center gap-1.5 text-[12px] leading-[1.4] font-medium text-link hover:underline"
          >
            {hidden} more {hidden === 1 ? "task" : "tasks"} due later · Show all
          </button>
        )}
        {ready && (stats.today > 0 || stats.week > 0) && (
          <Link
            href="/today/completed"
            className="mx-2 mt-3 flex items-center gap-2 border-t border-line pt-3 text-[12px] leading-[1.4] font-medium text-fg-secondary hover:text-fg"
          >
            <span className="inline-flex size-4 items-center justify-center rounded-full bg-green text-white">
              <Icon name="check" size={10} />
            </span>
            {stats.today} done today · {stats.week} this week
            <span className="ml-auto inline-flex items-center gap-1 text-link">
              History <Icon name="chevron-right" size={12} />
            </span>
          </Link>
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
