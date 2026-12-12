"use client";

import { addMinutes, format, setHours, setMinutes } from "date-fns";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { MiniMonth } from "@/components/ui/date-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { fmtTime, isSameDay } from "@/lib/dates";
import { findSlots } from "@/lib/slots";
import { useStore } from "@/lib/store";
import type { Task } from "@/lib/types";

/** "Add to calendar" popover (Figma 1:973 §3): three free slots + a manual picker. */
export function AddToCalendar({ task, children }: { task: Task; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setPicking(false);
      }}
    >
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-[320px] p-0">
        {open && (
          <Body
            task={task}
            picking={picking}
            setPicking={setPicking}
            close={() => setOpen(false)}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

function Body({
  task,
  picking,
  setPicking,
  close,
}: {
  task: Task;
  picking: boolean;
  setPicking: (v: boolean) => void;
  close: () => void;
}) {
  const events = useStore((s) => s.events);
  const settings = useStore((s) => s.settings);
  const blockTask = useStore((s) => s.blockTask);
  const toast = useStore((s) => s.toast);
  const dur = task.estimateMin ?? 30;
  const slots = useMemo(
    () =>
      findSlots({
        events,
        durationMin: dur,
        now: new Date(),
        workStart: settings.workStart,
        shutdownTime: settings.shutdownTime,
        bestHours: [9, 11],
      }),
    [events, dur, settings.workStart, settings.shutdownTime],
  );
  const [sel, setSel] = useState(0);
  const [day, setDay] = useState<Date | null>(null);
  const [time, setTime] = useState("09:00");

  const commit = (start: Date) => {
    blockTask(task.id, start, dur);
    toast(`Blocked ${format(start, "EEE")} ${fmtTime(start)} for “${task.title}”`);
    close();
  };
  const label = (s: { start: Date; end: Date }) => {
    const d = isSameDay(s.start, new Date())
      ? "Today"
      : // eslint-disable-next-line react-hooks/purity
        isSameDay(s.start, new Date(Date.now() + 864e5))
        ? "Tomorrow"
        : format(s.start, "EEE, MMM d");
    return `${d} · ${fmtTime(s.start).replace(" ", " ")} – ${fmtTime(s.end)}`;
  };

  if (picking) {
    return (
      <div className="p-4">
        <button
          type="button"
          onClick={() => setPicking(false)}
          className="mb-3 flex items-center gap-1 text-label-sm text-fg-secondary hover:text-fg"
        >
          <Icon name="chevron-left" size={12} /> Back to free slots
        </button>
        <MiniMonth value={day} onSelect={setDay} />
        <div className="mt-3 flex items-center gap-2">
          <label htmlFor="atc-time" className="text-label-sm text-fg-secondary">
            Start
          </label>
          <input
            id="atc-time"
            type="time"
            step={900}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="h-8 flex-1 rounded-md border border-line px-2 text-label"
          />
        </div>
        <button
          type="button"
          disabled={!day}
          onClick={() => {
            const [h, m] = time.split(":").map(Number);
            commit(setMinutes(setHours(day!, h), m));
          }}
          className="mt-3 h-9 w-full rounded-lg bg-blue text-label font-medium text-white disabled:opacity-40"
        >
          Block {dur}m
        </button>
      </div>
    );
  }
  return (
    <div>
      <div className="px-4 pt-4">
        <h3 className="text-section">Add to calendar</h3>
        <p className="mt-0.5 truncate text-caption text-fg-tertiary">
          {task.title} · {dur}m
        </p>
      </div>
      <div className="px-2 pt-4">
        <p className="px-2 pb-1 text-eyebrow text-fg-tertiary">Free slots</p>
        {slots.length === 0 && (
          <p className="px-2 py-3 text-label text-fg-secondary">
            No free slots this week. Pick a time manually.
          </p>
        )}
        {slots.map((s, i) => (
          <button
            key={s.start.toISOString()}
            type="button"
            onClick={() => (sel === i ? commit(s.start) : setSel(i))}
            onDoubleClick={() => commit(s.start)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left",
              sel === i ? "bg-blue-tint text-blue" : "hover:bg-subtle",
            )}
          >
            <Icon name="calendar" size={16} className={sel === i ? "" : "text-fg-secondary"} />
            <span className="flex-1">
              <span className="block text-label">{label(s)}</span>
              <span
                className={cn(
                  "block text-caption",
                  sel === i ? "text-blue/80" : "text-fg-tertiary",
                )}
              >
                {s.label}
              </span>
            </span>
            {sel === i && <Icon name="check" size={16} />}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left text-label hover:bg-subtle"
        >
          <Icon name="clock" size={16} className="text-fg-secondary" />
          <span className="flex-1">Pick a date &amp; time…</span>
          <Icon name="chevron-right" size={14} className="text-fg-secondary" />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 rounded-b-xl bg-subtle px-4 py-3">
        <span className="text-caption text-fg-secondary">
          Tip: drag any task onto the week to place it.
        </span>
        {slots[sel] && (
          <button
            type="button"
            onClick={() => commit(slots[sel].start)}
            className="h-8 shrink-0 rounded-md bg-blue px-3 text-label-sm font-medium text-white"
          >
            Add
          </button>
        )}
      </div>
    </div>
  );
}

export { addMinutes };
