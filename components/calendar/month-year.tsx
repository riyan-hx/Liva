"use client";

import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { cn } from "@/lib/cn";
import { EVENT_COLORS } from "@/lib/colors";
import { dt } from "@/lib/dates";
import type { CalendarEvent } from "@/lib/types";

export function MonthView({
  month,
  events,
  now,
  onPickDay,
  onSelect,
}: {
  month: Date;
  events: CalendarEvent[];
  now: Date;
  onPickDay: (d: Date) => void;
  onSelect?: (id: string, rect: DOMRect) => void;
}) {
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });
  return (
    <div
      className="overflow-hidden rounded-xl border border-line bg-surface"
      data-testid="month-view"
    >
      <div className="grid grid-cols-7 border-b border-line">
        {days.slice(0, 7).map((d) => (
          <div key={d.toISOString()} className="py-2 text-center text-label text-fg-secondary">
            {format(d, "EEE")}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const evs = events
            .filter((e) => isSameDay(dt(e.start), d))
            .sort((a, b) => +dt(a.start) - +dt(b.start));
          const isToday = isSameDay(d, now);
          return (
            <div
              key={d.toISOString()}
              className={cn(
                "min-h-[104px] border-r border-b border-line p-1.5 last:border-r-0",
                !isSameMonth(d, month) && "bg-canvas/60",
              )}
            >
              <button
                type="button"
                onClick={() => onPickDay(d)}
                aria-label={`Open ${format(d, "EEEE, MMMM d")}`}
                className={cn(
                  "mb-1 inline-flex size-6 items-center justify-center rounded-full text-label hover:bg-subtle",
                  isToday && "bg-red font-medium text-white hover:bg-red",
                  !isSameMonth(d, month) && !isToday && "text-fg-tertiary",
                )}
              >
                {format(d, "d")}
              </button>
              <div className="flex flex-col gap-0.5">
                {evs.slice(0, 3).map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={(ev) => onSelect?.(e.id, ev.currentTarget.getBoundingClientRect())}
                    className="truncate rounded-xs px-1.5 py-px text-left text-caption"
                    style={{
                      background: EVENT_COLORS[e.color].tint,
                      color: EVENT_COLORS[e.color].text,
                    }}
                  >
                    {e.title}
                  </button>
                ))}
                {evs.length > 3 && (
                  <span className="px-1.5 text-caption text-fg-tertiary">
                    +{evs.length - 3} more
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function YearView({
  year,
  events,
  now,
  onPickMonth,
}: {
  year: Date;
  events: CalendarEvent[];
  now: Date;
  onPickMonth: (d: Date) => void;
}) {
  const months = Array.from({ length: 12 }, (_, i) => addMonths(startOfYear(year), i));
  const count = new Map<string, number>();
  for (const e of events)
    count.set(
      format(dt(e.start), "yyyy-MM-dd"),
      (count.get(format(dt(e.start), "yyyy-MM-dd")) ?? 0) + 1,
    );
  return (
    <div
      className="grid grid-cols-4 gap-4 rounded-xl border border-line bg-surface p-5"
      data-testid="year-view"
    >
      {months.map((m) => {
        const days = eachDayOfInterval({
          start: startOfWeek(m, { weekStartsOn: 1 }),
          end: endOfWeek(endOfMonth(m), { weekStartsOn: 1 }),
        });
        return (
          <button
            key={m.toISOString()}
            type="button"
            onClick={() => onPickMonth(m)}
            className="rounded-lg p-2 text-left hover:bg-canvas"
            aria-label={`Open ${format(m, "MMMM yyyy")}`}
          >
            <div className={cn("mb-1 text-label font-medium", isSameMonth(m, now) && "text-red")}>
              {format(m, "MMMM")}
            </div>
            <div className="grid grid-cols-7 gap-px text-center text-[10px]">
              {days.map((d) => {
                const n = count.get(format(d, "yyyy-MM-dd")) ?? 0;
                return (
                  <span
                    key={d.toISOString()}
                    className={cn(
                      "rounded-full py-0.5",
                      !isSameMonth(d, m) && "invisible",
                      isSameDay(d, now) && "bg-red text-white",
                      n > 3
                        ? "bg-blue-tint font-bold text-blue"
                        : n > 0
                          ? "bg-subtle"
                          : "text-fg-secondary",
                    )}
                  >
                    {format(d, "d")}
                  </span>
                );
              })}
            </div>
          </button>
        );
      })}
    </div>
  );
}
