"use client";

import {
  addDays,
  addMinutes,
  differenceInCalendarDays,
  format,
  isSameDay,
  startOfDay,
} from "date-fns";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { EVENT_COLORS } from "@/lib/colors";
import { dt, fmtTime } from "@/lib/dates";
import type { CalendarEvent } from "@/lib/types";

export const TASK_DRAG_TYPE = "application/x-liva-task";
const GUTTER = 64;
const SNAP = 15;

interface Props {
  days: Date[];
  events: CalendarEvent[];
  now: Date;
  hourHeight?: number;
  height?: number | string;
  selectedId?: string | null;
  loading?: boolean;
  onSelect?: (id: string | null, rect?: DOMRect) => void;
  onEventChange?: (id: string, next: { start: Date; end: Date }) => void;
  onDropTask?: (taskId: string, start: Date) => void;
  onCreate?: (start: Date) => void;
  className?: string;
}

interface Placed {
  ev: CalendarEvent;
  startMin: number;
  endMin: number;
  lane: number;
  lanes: number;
}

/** Lay out overlapping events of one day side by side. */
function layout(events: CalendarEvent[]): Placed[] {
  const items = events
    .map((ev) => {
      const s = dt(ev.start);
      const e = dt(ev.end);
      const startMin = s.getHours() * 60 + s.getMinutes();
      const endMin = Math.max(startMin + 15, e.getHours() * 60 + e.getMinutes() || 24 * 60);
      return { ev, startMin, endMin, lane: 0, lanes: 1 };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  let cluster: Placed[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = cluster.reduce((m, c) => Math.max(m, c.lane + 1), 1);
    cluster.forEach((c) => (c.lanes = lanes));
    cluster = [];
  };
  for (const it of items) {
    if (it.startMin >= clusterEnd) {
      flush();
      clusterEnd = -1;
    }
    const used = new Set(cluster.filter((c) => c.endMin > it.startMin).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    it.lane = lane;
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.endMin);
  }
  flush();
  return items;
}

export function WeekGrid({
  days,
  events,
  now,
  hourHeight = 43,
  height = 470,
  selectedId,
  loading,
  onSelect,
  onEventChange,
  onDropTask,
  onCreate,
  className,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const cols = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{
    id: string;
    dayIdx: number;
    startMin: number;
    endMin: number;
  } | null>(null);
  const [hint, setHint] = useState<{ dayIdx: number; min: number } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, 8 * hourHeight - 12);
  }, [hourHeight]);

  const perDay = useMemo(
    () => days.map((d) => layout(events.filter((e) => !e.allDay && isSameDay(dt(e.start), d)))),
    [days, events],
  );
  const allDay = events.filter((e) => e.allDay);
  const px = (min: number) => (min / 60) * hourHeight;
  const toMin = (y: number) => Math.round(((y / hourHeight) * 60) / SNAP) * SNAP;

  const pointerPos = useCallback(
    (clientX: number, clientY: number) => {
      const r = cols.current!.getBoundingClientRect();
      const colW = r.width / days.length;
      const dayIdx = Math.min(days.length - 1, Math.max(0, Math.floor((clientX - r.left) / colW)));
      const min = Math.min(24 * 60 - SNAP, Math.max(0, toMin(clientY - r.top)));
      return { dayIdx, min };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [days.length, hourHeight],
  );

  const beginDrag = (e: React.PointerEvent, p: Placed, mode: "move" | "resize", dayIdx: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget as HTMLElement;
    const startY = e.clientY;
    const startX = e.clientX;
    const dur = p.endMin - p.startMin;
    const rect = (target.closest("[data-event]") as HTMLElement).getBoundingClientRect();
    moved.current = false;
    const grab = pointerPos(startX, startY).min - p.startMin; // keep the grab point under the cursor
    let last: { id: string; dayIdx: number; startMin: number; endMin: number } | null = null;

    const onMove = (m: PointerEvent) => {
      // events from calendars you can only view can't be moved; a click still opens them
      if (p.ev.google?.readOnly) return;
      if (Math.abs(m.clientY - startY) + Math.abs(m.clientX - startX) > 4) moved.current = true;
      if (!moved.current) return;
      const pos = pointerPos(m.clientX, m.clientY);
      if (mode === "move") {
        const startMin = Math.min(24 * 60 - dur, Math.max(0, pos.min - grab));
        last = { id: p.ev.id, dayIdx: pos.dayIdx, startMin, endMin: startMin + dur };
      } else {
        last = {
          id: p.ev.id,
          dayIdx,
          startMin: p.startMin,
          endMin: Math.max(p.startMin + SNAP, pos.min),
        };
      }
      setDrag(last);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setDrag(null);
      // Save outside any state updater: updaters run during render, and saving there
      // updates other components mid-render (React "setState in render" error).
      if (last && moved.current) {
        const day = days[last.dayIdx];
        onEventChange?.(p.ev.id, {
          start: addMinutes(startOfDay(day), last.startMin),
          end: addMinutes(startOfDay(day), last.endMin),
        });
      } else {
        onSelect?.(p.ev.id, rect);
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const today = days.findIndex((d) => isSameDay(d, now));
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const hours = Array.from({ length: 24 }, (_, h) => h);
  const hourLabel = (h: number) =>
    h === 0 ? "" : h === 12 ? "Noon" : h < 12 ? `${h} AM` : `${h - 12} PM`;

  return (
    <div className={cn("overflow-x-auto rounded-xl border border-line bg-surface", className)}>
      <div className={cn(days.length > 3 && "min-w-[640px]")}>
        {/* day header */}
        <div className="flex border-b border-line" style={{ paddingLeft: GUTTER }}>
          {days.map((d) => {
            const isToday = isSameDay(d, now);
            return (
              <div
                key={d.toISOString()}
                className="flex h-12 flex-1 items-center justify-center gap-1.5"
              >
                <span className={cn("text-[11.5px]", isToday ? "text-red" : "text-fg-secondary")}>
                  {format(d, "EEE")}
                </span>
                <span
                  className={cn(
                    "inline-flex min-w-7 items-center justify-center rounded-full text-[17.7px]",
                    isToday ? "size-7 bg-red font-medium text-white" : "text-fg",
                  )}
                >
                  {format(d, "d")}
                </span>
              </div>
            );
          })}
        </div>

        {/* all-day */}
        <div className="relative flex border-b border-line" style={{ minHeight: 32 }}>
          <div
            className="flex shrink-0 items-center justify-center text-caption text-fg-tertiary"
            style={{ width: GUTTER }}
          >
            all-day
          </div>
          <div
            className="relative flex-1 py-1"
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${days.length}, 1fr)`,
              rowGap: 2,
            }}
          >
            {allDay.map((e, i) => {
              const s = Math.max(0, differenceInCalendarDays(dt(e.start), days[0]));
              const en = Math.min(days.length - 1, differenceInCalendarDays(dt(e.end), days[0]));
              if (en < 0 || s > days.length - 1) return null;
              const c = EVENT_COLORS[e.color];
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={(ev) => onSelect?.(e.id, ev.currentTarget.getBoundingClientRect())}
                  style={{
                    gridColumn: `${s + 1} / ${en + 2}`,
                    gridRow: i + 1,
                    background: c.tint,
                    color: c.text,
                  }}
                  className="mx-0.5 flex h-5 items-center gap-1.5 truncate rounded-sm px-2 text-left text-caption font-medium"
                >
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ background: c.solid }}
                  />
                  <span className="truncate">{e.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* scrolling hours */}
        <div ref={scroller} className="overflow-y-auto" style={{ height }}>
          <div className="relative flex" style={{ height: hourHeight * 24 }}>
            <div className="relative shrink-0" style={{ width: GUTTER }}>
              {hours.map((h) => (
                <div
                  key={h}
                  className="absolute right-2 -translate-y-1/2 text-caption text-fg-tertiary"
                  style={{ top: h * hourHeight }}
                >
                  {hourLabel(h)}
                </div>
              ))}
              {today >= 0 && (
                <div
                  className="absolute right-1 z-20 -translate-y-1/2 rounded-xs bg-red px-1.5 py-0.5 text-caption font-medium text-white"
                  style={{ top: px(nowMin) }}
                >
                  {format(now, "H:mm")}
                </div>
              )}
            </div>

            <div
              ref={cols}
              data-testid="week-columns"
              className="relative flex-1"
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes(TASK_DRAG_TYPE)) return;
                e.preventDefault();
                setHint(pointerPos(e.clientX, e.clientY));
              }}
              onDragLeave={() => setHint(null)}
              onDrop={(e) => {
                const id = e.dataTransfer.getData(TASK_DRAG_TYPE);
                if (!id) return;
                e.preventDefault();
                const pos = pointerPos(e.clientX, e.clientY);
                setHint(null);
                onDropTask?.(id, addMinutes(startOfDay(days[pos.dayIdx]), pos.min));
              }}
            >
              {hours.map((h) => (
                <div
                  key={h}
                  className="pointer-events-none absolute inset-x-0 border-t border-line"
                  style={{ top: h * hourHeight }}
                />
              ))}
              <div className="absolute inset-0 flex">
                {days.map((d, i) => (
                  <div
                    key={d.toISOString()}
                    className={cn(
                      "relative flex-1 border-l border-line",
                      i === 0 && "border-l-0 sm:border-l",
                    )}
                    onDoubleClick={(e) => {
                      if (e.target !== e.currentTarget) return;
                      const pos = pointerPos(e.clientX, e.clientY);
                      onCreate?.(addMinutes(startOfDay(d), pos.min));
                    }}
                  >
                    {loading && i % 2 === 0 && (
                      <div className="absolute inset-x-1 top-[30%] h-16 animate-pulse rounded-md bg-subtle" />
                    )}
                    {perDay[i].map((p) => {
                      const live = drag?.id === p.ev.id ? drag : null;
                      if (live && live.dayIdx !== i) return null;
                      const startMin = live ? live.startMin : p.startMin;
                      const endMin = live ? live.endMin : p.endMin;
                      return (
                        <EventBlock
                          key={p.ev.id}
                          p={{ ...p, startMin, endMin }}
                          px={px}
                          selected={selectedId === p.ev.id}
                          dragging={!!live}
                          onPointerDown={(e, mode) => beginDrag(e, p, mode, i)}
                        />
                      );
                    })}
                    {/* ghost in a different column while dragging across days */}
                    {drag &&
                      drag.dayIdx === i &&
                      !perDay[i].some((p) => p.ev.id === drag.id) &&
                      (() => {
                        const src = events.find((e) => e.id === drag.id);
                        if (!src) return null;
                        return (
                          <EventBlock
                            p={{
                              ev: src,
                              startMin: drag.startMin,
                              endMin: drag.endMin,
                              lane: 0,
                              lanes: 1,
                            }}
                            px={px}
                            selected={false}
                            dragging
                            onPointerDown={() => {}}
                          />
                        );
                      })()}
                    {hint && hint.dayIdx === i && (
                      <>
                        <div
                          className="pointer-events-none absolute inset-x-1 z-30 rounded-md border border-dashed border-blue bg-blue-tint/60"
                          style={{ top: px(hint.min), height: px(30) }}
                        />
                        <div
                          className="pointer-events-none absolute left-1/2 z-40 -translate-x-1/2 rounded-md bg-inverse px-2 py-1 text-caption font-medium whitespace-nowrap text-white"
                          style={{ top: px(hint.min) + px(30) + 4 }}
                        >
                          Drop to schedule · {format(d, "EEE")}{" "}
                          {fmtTime(addMinutes(startOfDay(d), hint.min))
                            .replace(" AM", "")
                            .replace(" PM", "")}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
              {today >= 0 && (
                <div
                  className="pointer-events-none absolute right-0 left-0 z-20 h-px bg-red"
                  style={{ top: px(nowMin) }}
                  data-testid="now-line"
                >
                  <span
                    className="absolute -top-[3px] size-[7px] rounded-full bg-red"
                    style={{ left: `${(today / days.length) * 100}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EventBlock({
  p,
  px,
  selected,
  dragging,
  onPointerDown,
}: {
  p: Placed;
  px: (min: number) => number;
  selected: boolean;
  dragging: boolean;
  onPointerDown: (e: React.PointerEvent, mode: "move" | "resize") => void;
}) {
  const { ev } = p;
  const c = EVENT_COLORS[ev.color];
  const h = Math.max(px(p.endMin - p.startMin) - 2, 18);
  const small = h < 34;
  return (
    <div
      data-event={ev.id}
      role="button"
      tabIndex={0}
      aria-label={`${ev.title}, ${fmtTime(dt(ev.start))}`}
      onPointerDown={(e) => onPointerDown(e, "move")}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.currentTarget as HTMLElement).click();
      }}
      style={{
        top: px(p.startMin) + 1,
        height: h,
        left: `calc(${(p.lane / p.lanes) * 100}% + 2px)`,
        width: `calc(${100 / p.lanes}% - 4px)`,
        background: ev.suggestedBy ? "transparent" : c.tint,
        color: "#1d1d1f",
        borderLeft: `3px solid ${c.solid}`,
        boxShadow: selected ? `0 0 0 2px ${c.solid}` : undefined,
      }}
      className={cn(
        "absolute z-10 cursor-grab touch-none overflow-hidden rounded-sm px-1.5 py-1 text-left select-none",
        ev.suggestedBy && "border border-dashed border-purple",
        dragging && "z-30 cursor-grabbing opacity-90 shadow-popover",
        ev.missed && "opacity-50",
      )}
    >
      <div
        className={cn(
          "truncate text-caption leading-[1.25] font-medium",
          ev.missed && "line-through",
        )}
      >
        {ev.suggestedBy ? "Suggested · " : ""}
        {ev.title}
      </div>
      {!small && (
        <div className="truncate text-caption" style={{ color: c.text }}>
          {fmtTime(addMinutes(startOfDay(dt(ev.start)), p.startMin))} –{" "}
          {fmtTime(addMinutes(startOfDay(dt(ev.start)), p.endMin))}
        </div>
      )}
      <div
        aria-hidden
        onPointerDown={(e) => onPointerDown(e, "resize")}
        className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize"
      />
    </div>
  );
}

export function weekDays(start: Date, n = 7) {
  return Array.from({ length: n }, (_, i) => addDays(start, i));
}
