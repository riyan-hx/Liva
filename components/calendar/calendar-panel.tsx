"use client";

import { addDays, addMonths, addYears, format, startOfWeek } from "date-fns";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { IconButton } from "@/components/ui/button";
import { Segmented } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { COLOR_ORDER, EVENT_COLORS, groupName } from "@/lib/colors";
import { useNow } from "@/lib/hooks";
import { useGoogle } from "@/lib/google/auth";
import { useStore } from "@/lib/store";
import type { CalendarEvent, EventColor } from "@/lib/types";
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
  const google = useGoogle((g) => g.status);
  // a week of columns doesn't fit a phone: start on the day view there
  const [view, setView] = useState<CalView>(() =>
    initialView === "week" &&
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 639px)").matches
      ? "day"
      : initialView,
  );
  const [cursor, setCursor] = useState(() => new Date());
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState<{ id: string; rect: DOMRect } | null>(null);
  const [hiddenGroups, setHiddenGroups] = useState<EventColor[]>([]);
  const groupNames = useStore((s) => s.settings.eventGroups);

  const shown = useMemo(
    () =>
      events.filter(
        (e) =>
          !hiddenGroups.includes(e.color) &&
          (!query || e.title.toLowerCase().includes(query.toLowerCase())),
      ),
    [events, query, hiddenGroups],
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
        <div className="mb-2.5 flex flex-wrap items-center gap-2 sm:gap-3">
          <h2 className="mr-auto flex items-baseline gap-2 text-[22px] font-bold max-sm:w-full">
            {title}{" "}
            {view !== "year" && (
              <span className="font-normal text-fg-tertiary">{format(cursor, "yyyy")}</span>
            )}
          </h2>
          <Segmented
            large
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
          <div className="flex items-center rounded-[9px] border border-line bg-surface">
            <IconButton
              aria-label="Previous"
              onClick={() => step(-1)}
              className="h-auto w-auto rounded-none px-2.5 py-1.5"
            >
              <Icon name="chevron-left" size={14} />
            </IconButton>
            <button
              type="button"
              onClick={() => setCursor(new Date())}
              className="px-2.5 py-1.5 text-[13px] leading-[1.4] font-medium"
            >
              Today
            </button>
            <IconButton
              aria-label="Next"
              onClick={() => step(1)}
              className="h-auto w-auto rounded-none px-2.5 py-1.5"
            >
              <Icon name="chevron-right" size={14} />
            </IconButton>
          </div>
          <label className="flex items-center gap-1.5 rounded-[9px] border border-line bg-surface px-2.5 py-1.5 text-[13px] leading-[1.4] text-fg-secondary max-sm:hidden">
            <Icon name="search" size={14} />
            <input
              aria-label="Search events"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-[70px] bg-transparent outline-none placeholder:text-fg-tertiary"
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
            className="inline-flex size-8 items-center justify-center rounded-full bg-blue text-white hover:bg-[#0069e0]"
          >
            <Icon name="plus" size={16} />
          </button>
        </div>
      )}
      {(!connected || google === "expired") && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-orange-tint px-4 py-2.5 text-label text-[#8a5200]">
          {google === "expired"
            ? "Google Calendar needs reconnecting — showing your last synced events."
            : "Calendar not connected — showing Liva events only."}
          <Link href="/settings/integrations" className="font-medium underline">
            {google === "expired" ? "Reconnect" : "Connect"}
          </Link>
        </div>
      )}
      {children}
      <GroupBar
        events={events}
        names={groupNames}
        hidden={hiddenGroups}
        onToggle={(c) =>
          setHiddenGroups((h) => (h.includes(c) ? h.filter((x) => x !== c) : [...h, c]))
        }
        onShowAll={() => setHiddenGroups([])}
      />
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

/** Colour groups present in the calendar: click one to hide / show it. */
function GroupBar({
  events,
  names,
  hidden,
  onToggle,
  onShowAll,
}: {
  events: CalendarEvent[];
  names?: Partial<Record<EventColor, string>>;
  hidden: EventColor[];
  onToggle: (c: EventColor) => void;
  onShowAll: () => void;
}) {
  const counts = new Map<EventColor, number>();
  for (const e of events) counts.set(e.color, (counts.get(e.color) ?? 0) + 1);
  const used = COLOR_ORDER.filter((c) => counts.has(c));
  if (used.length < 2 && hidden.length === 0) return null;
  return (
    <div role="group" aria-label="Show groups" className="mb-3 flex flex-wrap items-center gap-1.5">
      {used.map((c) => {
        const on = !hidden.includes(c);
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(c)}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-label-sm font-medium transition-colors",
              on
                ? "border-line bg-surface text-fg hover:bg-canvas"
                : "border-dashed border-line-strong text-fg-tertiary",
            )}
          >
            <span
              className="size-2.5 rounded-full"
              style={{
                background: on ? EVENT_COLORS[c].solid : "transparent",
                boxShadow: on ? undefined : `inset 0 0 0 1.5px ${EVENT_COLORS[c].solid}`,
              }}
            />
            {groupName(c, names)}
          </button>
        );
      })}
      {hidden.length > 0 && (
        <button
          type="button"
          onClick={onShowAll}
          className="ml-1 text-label-sm font-medium text-link hover:underline"
        >
          Show all
        </button>
      )}
    </div>
  );
}
