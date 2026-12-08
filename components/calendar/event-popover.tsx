"use client";

import { addDays, addMinutes, differenceInMinutes, format } from "date-fns";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/icons";
import { Avatar, Switch } from "@/components/ui/controls";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { EVENT_COLORS } from "@/lib/colors";
import { dt, fmtRange } from "@/lib/dates";
import { findSlots } from "@/lib/slots";
import { useStore } from "@/lib/store";

/** Event popover: details, Join, Start focus, protect toggle, reschedule menu. */
export function EventPopover({
  eventId,
  anchor,
  onClose,
}: {
  eventId: string | null;
  anchor: DOMRect | null;
  onClose: () => void;
}) {
  const ev = useStore((s) => s.events.find((e) => e.id === eventId));
  const events = useStore((s) => s.events);
  const update = useStore((s) => s.updateEvent);
  const del = useStore((s) => s.deleteEvent);
  const toast = useStore((s) => s.toast);
  const startFocus = useStore((s) => s.startFocus);
  const settings = useStore((s) => s.settings);
  const router = useRouter();
  const ref = useRef({ getBoundingClientRect: () => anchor ?? new DOMRect() });
  useEffect(() => {
    ref.current = { getBoundingClientRect: () => anchor ?? new DOMRect() };
  }, [anchor]);
  if (!ev || !anchor) return null;
  const s = dt(ev.start);
  const e = dt(ev.end);
  const c = EVENT_COLORS[ev.color];
  const dur = differenceInMinutes(e, s);

  const move = (to: Date, label: string) => {
    const prev = { start: ev.start, end: ev.end };
    update(ev.id, { start: to.toISOString(), end: addMinutes(to, dur).toISOString() });
    toast(`Moved to ${label}`, () => update(ev.id, prev));
    onClose();
  };
  const next = findSlots({
    events: events.filter((x) => x.id !== ev.id),
    durationMin: dur,
    now: new Date(),
    workStart: settings.workStart,
    shutdownTime: settings.shutdownTime,
  })[0];

  return (
    <Popover open onOpenChange={(o) => !o && onClose()}>
      <PopoverAnchor virtualRef={ref as never} />
      <PopoverContent align="start" side="right" className="w-[300px] p-4">
        <div className="flex items-start gap-3">
          <span className="mt-1 h-10 w-1 shrink-0 rounded-full" style={{ background: c.solid }} />
          <div className="min-w-0 flex-1">
            <h3 className="text-section">{ev.title}</h3>
            <p className="mt-0.5 text-label text-fg-secondary">
              {ev.allDay ? "All day" : `${format(s, "EEE, MMM d")} · ${fmtRange(s, e)}`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="text-fg-secondary hover:text-fg"
          >
            <Icon name="x" size={16} />
          </button>
        </div>
        {ev.attendees && (
          <div className="mt-3 flex items-center gap-2">
            <div className="flex -space-x-1.5">
              {ev.attendees.map((a) => (
                <Avatar
                  key={a.name}
                  initials={a.initials}
                  color={a.color}
                  size={24}
                  className="ring-2 ring-surface"
                />
              ))}
            </div>
            <span className="truncate text-caption text-fg-secondary">
              {ev.attendees.map((a) => a.name).join(" · ")}
            </span>
          </div>
        )}
        {!ev.allDay && (
          <div className="mt-4 flex flex-col gap-2.5 border-t border-line pt-3">
            <label className="flex items-center justify-between text-label">
              Protected block
              <Switch
                label="Protected block"
                checked={ev.protected}
                onCheckedChange={(v) => update(ev.id, { protected: v })}
              />
            </label>
            <label className="flex items-center justify-between text-label">
              Focus mode
              <Switch
                label="Focus mode"
                checked={ev.focusMode}
                onCheckedChange={(v) => update(ev.id, { focusMode: v })}
              />
            </label>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {ev.joinUrl && (
            <a
              href={ev.joinUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center rounded-full bg-blue px-3 text-label-sm font-medium text-white"
            >
              Join
            </a>
          )}
          {!ev.allDay && (
            <button
              type="button"
              onClick={() => {
                startFocus({ eventId: ev.id, taskId: ev.taskId, title: ev.title, plannedMin: dur });
                router.push(`/focus/${ev.id}`);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-inverse px-3 text-label-sm font-medium text-white"
            >
              <Icon name="focus" size={14} /> Start focus
            </button>
          )}
        </div>
        {!ev.allDay && (
          <div className="mt-4 border-t border-line pt-3">
            <p className="mb-1 text-eyebrow text-fg-tertiary">Reschedule</p>
            <Item onClick={() => move(addDays(s, 1), "tomorrow")}>Tomorrow, same time</Item>
            <Item onClick={() => move(addDays(s, 7), "next week")}>Next week, same time</Item>
            {next && (
              <Item onClick={() => move(next.start, `${format(next.start, "EEE h:mm a")}`)}>
                Next free slot · {format(next.start, "EEE h:mm a")}
              </Item>
            )}
            <Item
              danger
              onClick={() => {
                const copy = ev;
                del(ev.id);
                toast(`Deleted “${ev.title}”`, () => useStore.getState().addEvent(copy));
                onClose();
              }}
            >
              Delete
            </Item>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Item({
  children,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`block w-full rounded-md px-2 py-1.5 text-left text-label hover:bg-subtle ${danger ? "text-red" : ""}`}
    >
      {children}
    </button>
  );
}
