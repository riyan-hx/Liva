"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { dueState } from "@/lib/dates";
import type { Priority, TaskStatus } from "@/lib/types";

const base =
  "inline-flex items-center gap-[5px] rounded-full px-[9px] py-1 text-[12px] leading-[1.4] font-medium whitespace-nowrap";

export const PRIORITY: Record<Priority, { label: string; cls: string; dot: string }> = {
  high: { label: "High", cls: "bg-red-tint text-red", dot: "bg-red" },
  medium: { label: "Medium", cls: "bg-orange-tint text-orange", dot: "bg-orange" },
  low: { label: "Low", cls: "bg-muted text-fg-secondary", dot: "bg-gray" },
  none: { label: "None", cls: "bg-canvas text-fg-tertiary", dot: "bg-line-strong" },
};

export function PriorityChip({ level }: { level: Priority }) {
  const p = PRIORITY[level];
  return (
    <span className={cn(base, p.cls)}>
      <span className={cn("size-1.5 rounded-full", p.dot)} />
      {p.label}
    </span>
  );
}

export const STATUS: Record<TaskStatus, { label: string; cls: string }> = {
  not_started: { label: "Not started", cls: "bg-muted text-fg-secondary" },
  in_progress: { label: "In progress", cls: "bg-blue-tint text-blue" },
  review: { label: "Review", cls: "bg-purple-tint text-purple" },
  blocked: { label: "Blocked", cls: "bg-orange-tint text-[#c77700]" },
  done: { label: "Done", cls: "bg-green-tint text-[#1e8e3e]" },
};

export function StatusChip({
  status,
  onChange,
}: {
  status: TaskStatus;
  onChange?: (s: TaskStatus) => void;
}) {
  const s = STATUS[status];
  const chip = (
    <span className={cn(base, s.cls)}>
      {s.label}
      {onChange && <Icon name="chevron-down" size={10} />}
    </span>
  );
  if (!onChange) return chip;
  return (
    <Dropdown.Root>
      <Dropdown.Trigger aria-label={`Status: ${s.label}`} className="rounded-full outline-offset-2">
        {chip}
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          align="start"
          sideOffset={4}
          className="z-50 min-w-40 rounded-lg border border-line bg-surface p-1 shadow-popover"
        >
          {(Object.keys(STATUS) as TaskStatus[]).map((k) => (
            <Dropdown.Item
              key={k}
              onSelect={() => onChange(k)}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-label outline-none data-[highlighted]:bg-subtle"
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  STATUS[k].cls.split(" ")[1].replace("text-", "bg-"),
                )}
              />
              {STATUS[k].label}
              {k === status && <Icon name="check" size={14} className="ml-auto" />}
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

export function DueChip({
  due,
  hasTime,
  now,
  onClick,
}: {
  due: Date | null;
  hasTime: boolean;
  now: Date;
  onClick?: () => void;
}) {
  const d = dueState(due, hasTime, now);
  const cls = {
    overdue: "bg-red-tint text-red",
    today: "bg-blue-tint text-blue",
    upcoming: "bg-canvas text-fg",
    none: "border border-dashed border-line-strong text-fg-tertiary",
  }[d.kind];
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(base, "rounded-md px-2", cls)}
    >
      <Icon name={d.kind === "overdue" ? "clock" : "calendar"} size={12} />
      {d.label}
    </Tag>
  );
}

const PILL = {
  ai: "bg-purple-tint text-purple",
  "on-track": "bg-green-tint text-[#1e8e3e]",
  adjust: "bg-orange-tint text-[#c77700]",
  "off-track": "bg-red-tint text-red",
} as const;
const PILL_DOT = {
  ai: "bg-purple",
  "on-track": "bg-green",
  adjust: "bg-orange",
  "off-track": "bg-red",
} as const;

export function StatusPill({
  kind,
  children,
}: {
  kind: keyof typeof PILL;
  children: React.ReactNode;
}) {
  return (
    <span className={cn(base, "h-[26px]", PILL[kind])}>
      <span className={cn("size-1.5 rounded-full", PILL_DOT[kind])} />
      {children}
    </span>
  );
}
