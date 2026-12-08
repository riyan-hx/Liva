"use client";

import { addDays, addMonths, addYears, format, startOfWeek } from "date-fns";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { IconButton } from "@/components/ui/button";
import { Segmented } from "@/components/ui/controls";
import { dt } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { EventPopover } from "./event-popover";
import { MonthView, YearView } from "./month-year";
import { WeekGrid, weekDays } from "./week-grid";

export type CalView = "day" | "week" | "month" | "year";

/** Shared calendar section: Day / Week / Month / Year with prev, Today, next and search. */
export function CalendarPanel({
  height = 470,
  initialView = "week",
  showHeader = true,
  children,
}: {
  height?: number;
  initialView?: CalView;
  showHeader?: boolean;
  children?: React.ReactNode;
}) {
  const now = useNow();
  const ready = useStore((s) => s.ready);
  const events = useStore((s) => s.events);
  const updateEvent = useStore((s) => s.updateEvent);
  const blockTask = useStore((s) => s.blockTask);
  const tasks = useStore((s) => s.tasks);
  const addEvent = useStore((s) => s.addEvent);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const toast = useStore((s) => s.toast);
  const connected = useStore((s) => s.calendarConnected);
  const [view, setView] = useState<CalView>(initialView);
  const [cursor, setCursor] = useState(() => new Date());
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState<{ id: string; rect: DOMRect } | null>(null);

  const shown = useMemo(
    () =>
      query ? events.filter((e) => e.title.toLowerCase().includes(query.toLowerCase())) : events,
    [events, query],
  );
  const days = view === "day" ? [cursor] : weekDays(startOfWeek(cursor, { weekStartsOn }));
  const step = (dir: 1 | -1) =>
    setCursor((c) =>
      view === "day"
        ? addDays(c, dir)
        : view === "week"
          ? addDays(c, 7 * dir)
          : view === "month"
            ? addMonths(c, dir)
            : addYears(c, dir),
    );

  const title = view === "year" ? format(cursor, "yyyy") : format(cursor, "MMMM");
  return (
    <section aria-label="Calendar">
      {showHeader && (
        <div className="mb-3 flex items-center gap-3">
          <h2 className="mr-auto text-[24px] font-bold tracking-[-0.3px]">
            {title}{" "}
            {view !== "year" && (
              <span className="font-normal text-fg-tertiary">{format(cursor, "yyyy")}</span>
            )}
          </h2>
          <Segmented
            label="Calendar view"
            value={view}
            onChange={setView}
            options={[
              { value: "day", label: "Day" },
              { value: "week", label: "Week" },
              { value: "month", label: "Month" },
              { value: "year", label: "Year" },
            ]}
          />
          <div className="flex items-center rounded-xl border border-line bg-surface">
            <IconButton aria-label="Previous" onClick={() => step(-1)}>
              <Icon name="chevron-left" size={14} />
            </IconButton>
            <button
              type="button"
              onClick={() => setCursor(new Date())}
              className="h-8 px-3 text-label"
            >
              Today
            </button>
            <IconButton aria-label="Next" onClick={() => step(1)}>
              <Icon name="chevron-right" size={14} />
            </IconButton>
          </div>
          <label className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-label text-fg-secondary">
            <Icon name="search" size={14} />
            <input
              aria-label="Search events"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-24 bg-transparent outline-none placeholder:text-fg-tertiary"
            />
          </label>
          <button
            type="button"
            aria-label="New event"
            onClick={() => {
              const start = new Date(Math.ceil(Date.now() / 900000) * 900000);
              const ev = addEvent({
                title: "New event",
                start: start.toISOString(),
                end: new Date(+start + 3600000).toISOString(),
                kind: "personal",
                color: "blue",
              });
              toast("Event added — drag to adjust", () => useStore.getState().deleteEvent(ev.id));
            }}
            className="inline-flex size-10 items-center justify-center rounded-full bg-blue text-white hover:bg-[#0069e0]"
          >
            <Icon name="plus" size={18} />
          </button>
        </div>
      )}
      {!connected && (
        <div className="mb-3 flex items-center justify-between rounded-xl bg-orange-tint px-4 py-2.5 text-label text-[#8a5200]">
          Calendar not connected — showing Liva events only.
          <a href="/settings/integrations" className="font-medium underline">
            Connect
          </a>
        </div>
      )}
      {children}
      {view === "month" ? (
        <MonthView
          month={cursor}
          events={shown}
          now={now}
          onPickDay={(d) => {
            setCursor(d);
            setView("day");
          }}
          onSelect={(id, rect) => setSel({ id, rect })}
        />
      ) : view === "year" ? (
        <YearView
          year={cursor}
          events={shown}
          now={now}
          onPickMonth={(d) => {
            setCursor(d);
            setView("month");
          }}
        />
      ) : (
        <WeekGrid
          days={days}
          events={shown}
          now={now}
          height={height}
          loading={!ready}
          selectedId={sel?.id}
          onSelect={(id, rect) => setSel(id && rect ? { id, rect } : null)}
          onEventChange={(id, next) => {
            const ev = events.find((e) => e.id === id);
            if (!ev) return;
            const prev = { start: ev.start, end: ev.end };
            updateEvent(id, { start: next.start.toISOString(), end: next.end.toISOString() });
            toast(`Moved “${ev.title}” to ${format(next.start, "EEE h:mm a")}`, () =>
              updateEvent(id, prev),
            );
          }}
          onDropTask={(taskId, start) => {
            const t = tasks.find((x) => x.id === taskId);
            if (!t) return;
            blockTask(taskId, start);
            toast(`Scheduled “${t.title}” · ${format(start, "EEE h:mm a")}`);
          }}
          onCreate={(start) => {
            const ev = addEvent({
              title: "New event",
              start: start.toISOString(),
              end: new Date(+start + 3600000).toISOString(),
              kind: "personal",
              color: "blue",
            });
            setSel({ id: ev.id, rect: new DOMRect(window.innerWidth / 2, 200, 10, 10) });
          }}
        />
      )}
      <EventPopover
        eventId={sel?.id ?? null}
        anchor={sel?.rect ?? null}
        onClose={() => setSel(null)}
      />
    </section>
  );
}
