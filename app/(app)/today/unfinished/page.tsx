"use client";

import { addDays, startOfDay } from "date-fns";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { TASK_DRAG_TYPE } from "@/components/calendar/week-grid";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MiniMonth } from "@/components/ui/date-picker";
import { Skeleton } from "@/components/ui/controls";
import { CompanyAvatar } from "@/components/brand";
import { cn } from "@/lib/cn";
import { format } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { decisionGroup, type DecisionGroup } from "@/lib/rollover";
import { dayCapacity } from "@/lib/slots";
import { useStore } from "@/lib/store";
import type { Task } from "@/lib/types";

const GROUPS: { key: DecisionGroup; label: string }[] = [
  { key: "yesterday", label: "From yesterday" },
  { key: "week", label: "Earlier this week" },
  { key: "older", label: "Older than a week" },
];

export default function UnfinishedPage() {
  const now = useNow();
  const ready = useStore((s) => s.ready);
  const allTasks = useStore((s) => s.tasks);
  const workspaces = useStore((s) => s.workspaces);
  const events = useStore((s) => s.events);
  const settings = useStore((s) => s.settings);
  const { decide, bulk, toggleDone, addTask, deleteTask, toast } = useStore.getState();
  const [tab, setTab] = useState<string>("all");
  const [oldestFirst, setOldestFirst] = useState(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const last = useRef<string | null>(null);
  const [bannerGone, setBannerGone] = useState(false);

  const items = useMemo(
    () => allTasks.filter((t) => t.needsDecision && t.status !== "done"),
    [allTasks],
  );
  const tabs = [
    { id: "all", label: "All", n: items.length },
    ...workspaces
      .map((w) => ({
        id: w.id,
        label: w.name.replace("LUMID ", "").replace("Studio", "Studio"),
        n: items.filter((t) => t.workspaceId === w.id).length,
      }))
      .filter((t) => t.n > 0),
  ];
  const visible = items
    .filter(
      (t) =>
        (tab === "all" || t.workspaceId === tab) &&
        t.title.toLowerCase().includes(query.toLowerCase()),
    )
    .sort(
      (a, b) => (oldestFirst ? 1 : -1) * (a.lastRolledAt ?? "").localeCompare(b.lastRolledAt ?? ""),
    );
  const flat = visible.map((t) => t.id);
  const heavy = items.filter((t) => t.rolledCount >= 3);

  const toggle = (id: string, shift: boolean) => {
    setSelected((cur) => {
      if (shift && last.current) {
        const a = flat.indexOf(last.current);
        const b = flat.indexOf(id);
        const [lo, hi] = a < b ? [a, b] : [b, a];
        return [...new Set([...cur, ...flat.slice(lo, hi + 1)])];
      }
      return cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    });
    last.current = id;
  };

  const days = Array.from({ length: 5 }, (_, i) => addDays(startOfDay(now), i));
  const caps = days.map((d) => ({
    d,
    ...dayCapacity(events, d, {
      now,
      workStart: settings.workStart,
      shutdownTime: settings.shutdownTime,
    }),
  }));
  const selMin = selected.reduce(
    (m, id) => m + (allTasks.find((t) => t.id === id)?.estimateMin ?? 30),
    0,
  );
  const bestDay = caps.find((c) => c.freeMin >= selMin && c.d > startOfDay(now)) ?? caps[1];
  const fmtFree = (m: number) =>
    `${Math.floor(m / 60) ? `${Math.floor(m / 60)}h ` : ""}${String(m % 60).padStart(2, "0")}m free`.replace(
      /^(\d+)h 00m/,
      "$1h 00m",
    );

  const coachAll = () => {
    const order = caps
      .filter((c) => c.d >= startOfDay(addDays(now, 1)))
      .sort((a, b) => b.freeMin - a.freeMin);
    visible.forEach((t, i) => decide(t.id, "today", order[i % order.length].d));
    toast(
      `Coach rescheduled ${visible.length} task${visible.length === 1 ? "" : "s"} across your freest days`,
    );
  };
  const splitDrop = () => {
    for (const t of heavy) {
      if (t.rolledCount >= 5) deleteTask(t.id);
      else {
        const half = Math.max(10, Math.round((t.estimateMin ?? 30) / 2));
        addTask({
          ...t,
          id: undefined as never,
          title: `${t.title} — part 1`,
          estimateMin: half,
          rolledCount: 0,
          needsDecision: false,
          dueAt: addDays(startOfDay(now), 1).toISOString(),
        } as never);
        addTask({
          ...t,
          id: undefined as never,
          title: `${t.title} — part 2`,
          estimateMin: half,
          rolledCount: 0,
          needsDecision: false,
          dueAt: addDays(startOfDay(now), 2).toISOString(),
        } as never);
        deleteTask(t.id);
      }
    }
    setBannerGone(true);
    toast(`Split or dropped ${heavy.length} stuck task${heavy.length === 1 ? "" : "s"}`);
  };

  return (
    <div className="px-4 py-5 sm:px-6 lg:px-9 lg:py-8">
      <div className="mx-auto max-w-[1380px]">
        <div className="text-caption text-fg-tertiary">
          <Link href="/today" className="text-link">
            ‹ Today
          </Link>{" "}
          <span aria-hidden>/</span> Unfinished
        </div>
        <header className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-h1 text-[26px] sm:text-[34px]">Unfinished</h1>
          <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
            <label className="flex h-11 w-[250px] items-center gap-2 rounded-full bg-canvas px-4 text-label text-fg-tertiary max-sm:w-full">
              <Icon name="search" size={15} />
              <input
                aria-label="Search unfinished"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search unfinished"
                className="w-full bg-transparent outline-none placeholder:text-fg-tertiary"
              />
            </label>
            <Button
              variant="inverse"
              pill
              className="h-11 px-5"
              disabled={!visible.length}
              onClick={coachAll}
            >
              Let coach reschedule all
            </Button>
          </div>
        </header>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Workspace"
            className="inline-flex rounded-xl bg-subtle p-1"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "h-9 rounded-lg px-3.5 text-label",
                  tab === t.id
                    ? "bg-surface shadow-[0_1px_2px_rgba(0,0,0,.08)]"
                    : "text-fg-secondary",
                )}
              >
                {t.label} · {t.n}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setOldestFirst((v) => !v)}
            className="flex items-center gap-1.5 text-label text-fg-secondary"
          >
            Sort: {oldestFirst ? "oldest first" : "newest first"}{" "}
            <Icon name="chevron-down" size={13} />
          </button>
        </div>

        {heavy.length > 0 && !bannerGone && (
          <div className="mt-5 flex items-center gap-4 rounded-2xl bg-purple-tint px-5 py-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-purple text-white">
              <Icon name="sparkles" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-label font-semibold">
                {heavy.length} task{heavy.length > 1 ? "s have" : " has"} rolled over 3+ times
              </div>
              <div className="text-label text-fg-secondary">
                They&apos;re probably too big or not important.{" "}
                {heavy
                  .map((t) =>
                    t.rolledCount >= 5
                      ? `Drop “${t.title}”`
                      : `Split “${t.title}” into 2 smaller steps`,
                  )
                  .join(", and ")}{" "}
                for now?
              </div>
            </div>
            <Button variant="inverse" pill onClick={splitDrop}>
              Split &amp; drop
            </Button>
            <Button variant="ghost" pill onClick={() => setBannerGone(true)}>
              Not now
            </Button>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            {!ready ? (
              <Skeleton className="h-64" />
            ) : visible.length === 0 ? (
              <div className="rounded-2xl border border-line py-20 text-center">
                <p className="text-label font-medium text-green">All caught up ✓</p>
                <p className="mt-2 text-caption text-fg-secondary">
                  Nothing waiting on a decision.
                </p>
              </div>
            ) : (
              GROUPS.map((g) => {
                const rows = visible.filter((t) => decisionGroup(t, now) === g.key);
                if (!rows.length) return null;
                return (
                  <div key={g.key} className="mb-6">
                    <div className="mb-2 flex items-baseline gap-2">
                      <h2 className="text-section">{g.label}</h2>
                      <span className="text-caption text-fg-tertiary">
                        {g.key === "older"
                          ? "Coach suggests: decide or drop"
                          : g.key === "yesterday"
                            ? format(addDays(startOfDay(now), -1), "EEE, MMM d")
                            : `${format(addDays(startOfDay(now), -6), "MMM d")} – ${format(addDays(startOfDay(now), -2), "d")}`}
                      </span>
                    </div>
                    <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                      {rows.map((t) => (
                        <UnfinishedRow
                          key={t.id}
                          t={t}
                          selected={selected.includes(t.id)}
                          onSelect={(shift) => toggle(t.id, shift)}
                          onDone={() => toggleDone(t.id)}
                          onDecide={(a, d) => decide(t.id, a, d)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <aside
            className="self-start rounded-2xl border border-line p-5 sm:p-6"
            aria-label="Drop onto a day"
          >
            <h2 className="text-section">Drop onto a day</h2>
            <p className="mt-3 text-caption text-fg-secondary">
              Free time left for tasks, after meetings and focus blocks
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              {caps.map((c, i) => {
                const best = selected.length > 0 && bestDay?.d.getTime() === c.d.getTime();
                const pct = Math.min(100, Math.round((c.freeMin / (13 * 60)) * 100));
                const color =
                  c.tone === "green" ? "bg-green" : c.tone === "orange" ? "bg-orange" : "bg-red";
                return (
                  <div
                    key={c.d.toISOString()}
                    onDragOver={(e) =>
                      e.dataTransfer.types.includes(TASK_DRAG_TYPE) && e.preventDefault()
                    }
                    onDrop={(e) => {
                      const id = e.dataTransfer.getData(TASK_DRAG_TYPE);
                      if (id) decide(id, "today", c.d);
                    }}
                    onClick={() => selected.length && bulk(selected, "date", c.d)}
                    className={cn(
                      "rounded-xl bg-canvas px-3 py-3",
                      best && "border-2 border-dashed border-blue bg-blue-tint",
                      selected.length > 0 && "cursor-pointer",
                    )}
                  >
                    <div className="flex justify-between text-label">
                      <span>{i === 0 ? "Today" : format(c.d, "EEE d")}</span>
                      <span
                        className={cn(
                          "text-label-sm",
                          c.tone === "red" ? "text-red" : "text-fg-secondary",
                        )}
                      >
                        {fmtFree(c.freeMin)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full", color)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {best && (
                      <div className="mt-2 text-caption text-blue">
                        Coach pick for {selected.length} selected · fits in{" "}
                        {Math.floor(selMin / 60)}h {selMin % 60}m
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      </div>

      {selected.length > 0 && (
        <div
          role="toolbar"
          aria-label="Bulk actions"
          className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 animate-[slide-up_200ms_ease-out] items-center gap-2 rounded-2xl bg-inverse p-2 pl-4 text-white shadow-popover"
        >
          <span className="pr-3 text-label">{selected.length} selected</span>
          <BulkBtn
            icon="calendar"
            onClick={() => {
              bulk(selected, "today");
              setSelected([]);
            }}
          >
            Today
          </BulkBtn>
          <BulkBtn
            icon="moon"
            onClick={() => {
              bulk(selected, "tomorrow");
              setSelected([]);
            }}
          >
            Tomorrow
          </BulkBtn>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-label hover:bg-white/20"
              >
                <Icon name="calendar" size={14} /> Pick date
              </button>
            </PopoverTrigger>
            <PopoverContent side="top" align="center">
              <PopoverClose asChild>
                <div>
                  <MiniMonth
                    onSelect={(d) => {
                      bulk(selected, "date", d);
                      setSelected([]);
                    }}
                  />
                </div>
              </PopoverClose>
            </PopoverContent>
          </Popover>
          <BulkBtn
            icon="sparkles"
            onClick={() => {
              bulk(selected, "spread");
              setSelected([]);
            }}
          >
            Spread across week
          </BulkBtn>
          <button
            type="button"
            aria-label="Clear selection"
            onClick={() => setSelected([])}
            className="inline-flex size-9 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function BulkBtn({
  children,
  icon,
  onClick,
}: {
  children: React.ReactNode;
  icon: "calendar" | "moon" | "sparkles";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-label hover:bg-white/20"
    >
      <Icon name={icon} size={14} /> {children}
    </button>
  );
}

function UnfinishedRow({
  t,
  selected,
  onSelect,
  onDone,
  onDecide,
}: {
  t: Task;
  selected: boolean;
  onSelect: (shift: boolean) => void;
  onDone: () => void;
  onDecide: (a: "today" | "tomorrow" | "someday" | "drop", d?: Date) => void;
}) {
  const ws = useStore((s) => s.workspaces.find((w) => w.id === t.workspaceId));
  const btn =
    "inline-flex h-7 items-center gap-1 rounded-md border border-line px-2 text-caption font-medium hover:bg-subtle";
  return (
    <div
      draggable
      onDragStart={(e) => e.dataTransfer.setData(TASK_DRAG_TYPE, t.id)}
      className={cn("group flex items-center gap-3 px-4 py-3.5", selected && "bg-blue-tint")}
      data-testid="unfinished-row"
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={selected}
        aria-label={`Select ${t.title}`}
        onClick={(e) => onSelect(e.shiftKey)}
        className={cn(
          "inline-flex size-[18px] items-center justify-center rounded-xs border-[1.5px]",
          selected ? "border-blue bg-blue text-white" : "border-line-checkbox bg-surface",
        )}
      >
        {selected && <Icon name="check" size={11} />}
      </button>
      {ws?.avatar ? (
        <CompanyAvatar company={ws.avatar} size={24} />
      ) : (
        <span className="flex size-6 items-center justify-center rounded-full bg-muted text-caption font-semibold text-fg-secondary">
          {ws?.name[0]}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-label font-medium">{t.title}</div>
        <div className="text-caption text-fg-tertiary">
          {t.projectLabel ?? ws?.name} · {t.estimateMin}m
        </div>
      </div>
      <span
        className={cn(
          "inline-flex h-6 items-center gap-1 rounded-md px-2 text-caption",
          t.rolledCount >= 3 ? "bg-red-tint text-red" : "bg-canvas text-fg-secondary",
        )}
      >
        <Icon name="clock" size={11} /> Rolled {t.rolledCount}×
      </span>
      <div className="flex items-center gap-1.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={() => onDecide("today")}
          className={cn(btn, "border-transparent bg-blue-tint text-blue")}
        >
          <Icon name="calendar" size={12} /> Today
        </button>
        <button type="button" onClick={() => onDecide("tomorrow")} className={btn}>
          <Icon name="moon" size={12} /> Tomorrow
        </button>
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className={btn}>
              <Icon name="calendar" size={12} /> Pick date
            </button>
          </PopoverTrigger>
          <PopoverContent>
            <PopoverClose asChild>
              <div>
                <MiniMonth onSelect={(d) => onDecide("today", d)} />
              </div>
            </PopoverClose>
          </PopoverContent>
        </Popover>
        <button type="button" onClick={() => onDecide("someday")} className={btn}>
          <Icon name="idea" size={12} /> Someday
        </button>
        <button
          type="button"
          aria-label="Drop task"
          onClick={() => onDecide("drop")}
          className="inline-flex size-7 items-center justify-center rounded-md border border-red/30 text-red hover:bg-red-tint"
        >
          <Icon name="x" size={12} />
        </button>
      </div>
      <button
        type="button"
        aria-label="Mark done"
        onClick={onDone}
        className="text-fg-tertiary opacity-0 group-hover:opacity-100 hover:text-green"
      >
        <Icon name="check-circle" size={18} />
      </button>
    </div>
  );
}
