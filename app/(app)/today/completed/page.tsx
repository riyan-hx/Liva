"use client";

import { format, isToday, isYesterday } from "date-fns";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { PRIORITY } from "@/components/ui/chips";
import { Segmented, Skeleton } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { doneAt, historyGroups, historyStats, type Range } from "@/lib/history";
import { useNow, useWorkspaceTasks } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import type { Task } from "@/lib/types";

function dayLabel(d: Date) {
  return isToday(d) ? "Today" : isYesterday(d) ? "Yesterday" : format(d, "EEEE");
}

const fmtEstimate = (m: number) =>
  m >= 60 ? (m % 60 === 0 ? `${m / 60}h` : `${Math.floor(m / 60)}h ${m % 60}m`) : `${m}m`;

/** Everything you've finished: stats, a two-week chart and a searchable log. */
export default function HistoryPage() {
  const now = useNow();
  const ready = useStore((s) => s.ready);
  const tasks = useWorkspaceTasks();
  const [range, setRange] = useState<Range>("30d");
  const [query, setQuery] = useState("");

  const stats = useMemo(() => historyStats(tasks, now, 14), [tasks, now]);
  const groups = useMemo(() => historyGroups(tasks, now, range, query), [tasks, now, range, query]);
  const shown = groups.reduce((n, g) => n + g.items.length, 0);
  const max = Math.max(1, ...stats.daily.map((d) => d.count));

  return (
    <div className="mx-auto max-w-[1000px] px-4 pt-5 pb-8 sm:px-6 lg:px-9 lg:pt-7">
      <Link
        href="/today"
        className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-fg-secondary hover:text-fg"
      >
        <Icon name="chevron-left" size={14} /> Today
      </Link>
      <h1 className="text-[26px] leading-[1.12] font-bold tracking-[-0.65px] sm:text-[34px] sm:tracking-[-0.85px]">
        History
      </h1>
      <p className="mt-2 text-[13px] text-fg-secondary">
        Everything you&apos;ve finished. Completed tasks leave your To-Do list and live here.
      </p>

      {!ready ? (
        <Skeleton className="mt-5 h-[220px] rounded-[20px]" />
      ) : (
        <section
          aria-label="Progress"
          className="mt-5 flex flex-col gap-6 rounded-[20px] border border-line bg-surface p-4 shadow-card sm:flex-row sm:gap-8 sm:p-6"
        >
          <dl className="grid shrink-0 grid-cols-2 gap-x-8 gap-y-5">
            {(
              [
                ["Done today", stats.today],
                ["This week", stats.week],
                ["Per day (7d avg)", stats.avg7],
                ["Day streak", stats.streak],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-[12px] text-fg-tertiary">{label}</dt>
                <dd className="mt-1 text-[30px] leading-none font-bold tracking-[-0.6px]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <figure className="flex min-w-0 flex-1 flex-col">
            <figcaption className="text-[12px] text-fg-tertiary">Last 14 days</figcaption>
            <div
              className="mt-3 flex h-[120px] items-end gap-1.5"
              role="img"
              aria-label={`Tasks done per day over the last 14 days: ${stats.daily.map((d) => d.count).join(", ")}`}
            >
              {stats.daily.map((d) => (
                <div
                  key={+d.date}
                  title={`${format(d.date, "EEE, MMM d")}: ${d.count} done`}
                  className="flex h-full flex-1 flex-col justify-end"
                >
                  <div
                    className={cn(
                      "w-full rounded-t-[5px]",
                      d.count === 0 ? "bg-muted" : isToday(d.date) ? "bg-blue" : "bg-blue/40",
                    )}
                    style={{ height: d.count === 0 ? 3 : `${(d.count / max) * 100}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex gap-1.5 text-center text-[10px] text-fg-tertiary">
              {stats.daily.map((d) => (
                <span key={+d.date} className={cn("flex-1", isToday(d.date) && "text-blue")}>
                  {format(d.date, "EEEEE")}
                </span>
              ))}
            </div>
          </figure>
        </section>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="flex h-9 min-w-[200px] flex-1 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-fg-tertiary focus-within:border-blue">
          <Icon name="search" size={15} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search finished tasks"
            aria-label="Search finished tasks"
            className="flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-fg-tertiary"
          />
        </label>
        <Segmented
          label="Range"
          value={range}
          onChange={setRange}
          options={[
            { value: "7d", label: "7 days" },
            { value: "30d", label: "30 days" },
            { value: "all", label: "All" },
          ]}
        />
      </div>

      <section
        aria-label="Finished tasks"
        className="mt-4 rounded-[20px] border border-line bg-surface px-4 pt-3.5 pb-3.5 shadow-card"
      >
        {!ready ? (
          <Skeleton className="h-[52px]" />
        ) : shown === 0 ? (
          <p className="px-2 py-12 text-center text-[13px] text-fg-secondary">
            {query
              ? "No finished tasks match that search."
              : "Nothing finished in this range yet. Tick a task on Today and it will show up here."}
          </p>
        ) : (
          groups.map((g) => (
            <div key={+g.date}>
              <div className="flex items-center gap-2 px-2 pt-2 pb-0.5 text-[11px] leading-[1.4]">
                <span className="font-bold tracking-[0.44px] text-fg-secondary uppercase">
                  {dayLabel(g.date)}
                </span>
                <span className="text-fg-tertiary">
                  {format(g.date, "EEE, MMM d")} · {g.items.length} done
                </span>
              </div>
              {g.items.map((t) => (
                <HistoryRow key={t.id} task={t} />
              ))}
            </div>
          ))
        )}
      </section>
    </div>
  );
}

function HistoryRow({ task: t }: { task: Task }) {
  const setStatus = useStore((s) => s.setStatus);
  const deleteTask = useStore((s) => s.deleteTask);
  const addTask = useStore((s) => s.addTask);
  const toast = useStore((s) => s.toast);
  const ws = useStore((s) => s.workspaces.find((w) => w.id === t.workspaceId));
  const at = doneAt(t);
  const reopen = () => {
    setStatus(t.id, "not_started");
    toast(`Reopened “${t.title}”`, () => setStatus(t.id, "done"));
  };
  const meta = [
    at && t.completedAt ? `Done ${format(at, "h:mm a")}` : "Done",
    ws?.name,
    t.priority !== "none" ? PRIORITY[t.priority].label : null,
    t.estimateMin ? fmtEstimate(t.estimateMin) : null,
  ].filter(Boolean);

  return (
    <div className="group flex items-center gap-3 rounded-[10px] px-2 py-[7px] hover:bg-canvas">
      <button
        type="button"
        aria-label={`Reopen “${t.title}”`}
        onClick={reopen}
        className="inline-flex size-[18px] shrink-0 items-center justify-center rounded-full bg-green text-white"
      >
        <Icon name="check" size={11} />
      </button>
      <div className="min-w-0 flex-1 leading-[1.4]">
        <div className="truncate text-[14px] font-medium text-fg-secondary">{t.title}</div>
        <div className="truncate text-[12px] text-fg-tertiary">{meta.join(" · ")}</div>
      </div>
      <div className="flex gap-1 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={reopen}
          className="rounded-full px-3 py-1 text-[12px] font-medium text-fg-secondary hover:bg-muted"
        >
          Reopen
        </button>
        <button
          type="button"
          onClick={() => {
            const copy = { ...t };
            deleteTask(t.id);
            toast(`Deleted “${t.title}”`, () => addTask(copy));
          }}
          className="rounded-full px-3 py-1 text-[12px] font-medium text-red hover:bg-red-tint"
        >
          Delete
        </button>
      </div>
    </div>
  );
}
