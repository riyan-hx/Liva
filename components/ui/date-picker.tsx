"use client";

import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";

/** Month grid used by "Pick date" everywhere. */
export function MiniMonth({
  value,
  onSelect,
  weekStartsOn = 1,
}: {
  value?: Date | null;
  onSelect: (d: Date) => void;
  weekStartsOn?: 0 | 1;
}) {
  const [month, setMonth] = useState(value ?? new Date());
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn }),
  });
  const today = new Date();
  const heads = eachDayOfInterval({
    start: startOfWeek(today, { weekStartsOn }),
    end: addDays(startOfWeek(today, { weekStartsOn }), 6),
  });
  return (
    <div className="w-[232px]">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-label">{format(month, "MMMM yyyy")}</span>
        <div className="flex">
          <IconButton aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
            <Icon name="chevron-left" size={14} />
          </IconButton>
          <IconButton aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
            <Icon name="chevron-right" size={14} />
          </IconButton>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-caption text-fg-tertiary">
        {heads.map((h) => (
          <span key={h.toISOString()} className="py-1">
            {format(h, "EEEEE")}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const sel = value && isSameDay(d, value);
          return (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => onSelect(d)}
              className={cn(
                "m-px h-8 rounded-md text-label transition-colors hover:bg-subtle",
                !isSameMonth(d, month) && "text-fg-tertiary",
                isSameDay(d, today) && !sel && "font-bold text-blue",
                sel && "bg-blue text-white hover:bg-blue",
              )}
            >
              {format(d, "d")}
            </button>
          );
        })}
      </div>
    </div>
  );
}
