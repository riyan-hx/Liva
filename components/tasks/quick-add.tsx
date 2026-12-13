"use client";

import {
  addDays,
  addMinutes,
  format,
  setHours,
  setMinutes,
  startOfDay,
  startOfWeek,
} from "date-fns";
import { useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { PRIORITY } from "@/components/ui/chips";
import { Switch } from "@/components/ui/controls";
import { MiniMonth } from "@/components/ui/date-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import { fmtRange, isSameDay } from "@/lib/dates";
import { parseQuickAdd, type TokenKind } from "@/lib/quickadd";
import { overlaps } from "@/lib/slots";
import { useStore } from "@/lib/store";
import type { Priority } from "@/lib/types";
import { revealTask } from "@/lib/ui";

const PRIORITIES: Priority[] = ["high", "medium", "low", "none"];
const ESTIMATES = [15, 30, 45, 60, 90, 120];

/** Quick-add (Figma 1:973 §1). Natural language is parsed as you type; recognised tokens turn blue. */
export function QuickAdd({
  onClose,
  onAdded,
  autoFocus = true,
}: {
  onClose: () => void;
  /** Called with the new task so a list can reveal it (e.g. widen its filter). */
  onAdded?: (t: { dueAt?: string }) => void;
  autoFocus?: boolean;
}) {
  const workspaces = useStore((s) => s.workspaces);
  const goals = useStore((s) => s.goals);
  const events = useStore((s) => s.events);
  const addTask = useStore((s) => s.addTask);
  const blockTask = useStore((s) => s.blockTask);
  const toast = useStore((s) => s.toast);
  const wsFilter = useStore((s) => s.workspaceFilter);
  const [text, setText] = useState("");
  const [override, setOverride] = useState<{
    priority?: Priority;
    workspaceId?: string;
    estimateMin?: number;
    /** Date picked from the menu: null = explicitly no date. Wins over typed dates. */
    due?: { at: Date | null; hasTime: boolean };
  }>({});
  // On by default: a task typed with a time goes straight onto the calendar.
  const [block, setBlock] = useState(true);
  const input = useRef<HTMLInputElement>(null);

  const parsed = useMemo(
    () => parseQuickAdd(text, { now: new Date(), workspaces, goals }),
    [text, workspaces, goals],
  );
  const dueAt = override.due ? override.due.at : (parsed.dueAt ?? null);
  const dueHasTime = override.due ? override.due.hasTime : !!parsed.dueHasTime;
  const priority = override.priority ?? parsed.priority ?? "none";
  const workspaceId =
    override.workspaceId ??
    parsed.workspaceId ??
    (wsFilter === "all" ? workspaces[0]?.id : wsFilter);
  const estimate = override.estimateMin ?? parsed.estimateMin ?? parsed.rangeMin ?? 30;
  const ws = workspaces.find((w) => w.id === workspaceId);
  const canBlock = !!dueAt && dueHasTime;
  const blockEnd = dueAt ? addMinutes(dueAt, estimate) : null;
  const busy = dueAt && blockEnd ? overlaps(events, dueAt, blockEnd) : false;

  const submit = () => {
    const title = parsed.title.trim();
    if (!title) return;
    const t = addTask({
      title,
      workspaceId,
      goalId: parsed.goalId,
      priority,
      estimateMin: override.estimateMin ?? parsed.estimateMin ?? parsed.rangeMin,
      dueAt: dueAt?.toISOString(),
      dueHasTime: !!dueAt && dueHasTime,
      bucket: dueAt ? "scheduled" : "inbox",
    });
    const alreadyBlocked = useStore.getState().events.some((e) => e.taskId === t.id);
    if (block && canBlock && dueAt && !alreadyBlocked) blockTask(t.id, dueAt, estimate);
    toast(dueAt ? `Added “${title}”` : `Added “${title}” to Inbox`);
    revealTask(t.dueAt);
    onAdded?.(t);
    onClose();
  };

  const setDue = (at: Date | null, hasTime = false) =>
    setOverride({ ...override, due: { at, hasTime } });
  const setTime = (hhmm: string) => {
    if (!hhmm) return setDue(dueAt ? startOfDay(dueAt) : null, false);
    const [h, m] = hhmm.split(":").map(Number);
    const base = dueAt ?? new Date();
    setDue(setMinutes(setHours(startOfDay(base), h), m), true);
  };

  const cls: Record<TokenKind, string> = {
    date: "text-blue",
    time: "text-blue",
    priority: "text-blue",
    estimate: "text-blue",
    workspace: "text-blue",
    goal: "text-blue",
  };
  const segments: { t: string; kind?: TokenKind }[] = [];
  let i = 0;
  for (const tk of parsed.tokens) {
    if (tk.start > i) segments.push({ t: text.slice(i, tk.start) });
    segments.push({ t: text.slice(tk.start, tk.end), kind: tk.kind });
    i = tk.end;
  }
  if (i < text.length) segments.push({ t: text.slice(i) });

  const dueLabel = dueAt
    ? // eslint-disable-next-line react-hooks/purity
      `${isSameDay(dueAt, new Date()) ? "Today" : isSameDay(dueAt, new Date(Date.now() + 864e5)) ? "Tomorrow" : format(dueAt, "EEE, MMM d")}${dueHasTime ? ` · ${format(dueAt, "h:mm a")}` : ""}`
    : "No date";

  return (
    <div
      className="rounded-xl border-2 border-blue bg-surface p-4"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="flex items-center gap-3">
        <span className="size-[18px] shrink-0 rounded-full border-[1.5px] border-line-checkbox" />
        <div className="relative flex-1 text-[16px] font-medium">
          <div aria-hidden className="pointer-events-none absolute inset-0 whitespace-pre">
            {segments.map((s, n) => (
              <span key={n} className={s.kind ? cls[s.kind] : "text-fg"}>
                {s.t}
              </span>
            ))}
          </div>
          <input
            ref={input}
            autoFocus={autoFocus}
            aria-label="New task"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="What needs doing? Try “Send invoice tomorrow 3pm !high 30m”"
            className="relative w-full bg-transparent text-transparent caret-fg outline-none placeholder:text-fg-tertiary"
          />
        </div>
      </div>
      <div className="mt-3 ml-[30px] flex flex-wrap items-center gap-2">
        <Menu
          label="Due date"
          tone={dueAt ? "blue" : undefined}
          trigger={
            <>
              <Icon name="calendar" size={14} />
              {dueLabel}
            </>
          }
        >
          {(close) => (
            <div className="flex gap-3">
              <div className="flex w-[150px] flex-col gap-0.5">
                {(
                  [
                    ["Today", startOfDay(new Date())],
                    ["Tomorrow", startOfDay(addDays(new Date(), 1))],
                    ["Next week", startOfWeek(addDays(new Date(), 7), { weekStartsOn: 1 })],
                    ["No date", null],
                  ] as const
                ).map(([l, d]) => (
                  <MenuItem
                    key={l}
                    selected={d ? !!dueAt && isSameDay(d, dueAt) : !dueAt}
                    onSelect={() => {
                      // keep a time already chosen when switching the day
                      if (d && dueAt && dueHasTime)
                        setDue(setMinutes(setHours(d, dueAt.getHours()), dueAt.getMinutes()), true);
                      else setDue(d);
                      close();
                    }}
                  >
                    {l}
                    {d && (
                      <span className="ml-auto text-caption text-fg-tertiary">
                        {format(d, "EEE")}
                      </span>
                    )}
                  </MenuItem>
                ))}
                <label className="mt-2 border-t border-line px-2 pt-2 text-caption text-fg-secondary">
                  Time
                  <input
                    type="time"
                    aria-label="Due time"
                    value={dueAt && dueHasTime ? format(dueAt, "HH:mm") : ""}
                    onChange={(e) => setTime(e.target.value)}
                    className="mt-1 h-8 w-full rounded-lg border border-line px-2 text-label text-fg"
                  />
                </label>
              </div>
              <MiniMonth
                value={dueAt}
                onSelect={(d) => {
                  setDue(
                    dueHasTime && dueAt
                      ? setMinutes(setHours(d, dueAt.getHours()), dueAt.getMinutes())
                      : d,
                    dueHasTime && !!dueAt,
                  );
                  close();
                }}
              />
            </div>
          )}
        </Menu>
        <Menu
          label="Priority"
          tone={priority === "high" ? "red" : priority === "medium" ? "orange" : undefined}
          trigger={
            <>
              <span className={cn("size-1.5 rounded-full", PRIORITY[priority].dot)} />
              {PRIORITY[priority].label}
            </>
          }
        >
          {(close) =>
            PRIORITIES.map((p) => (
              <MenuItem
                key={p}
                selected={p === priority}
                onSelect={() => {
                  setOverride({ ...override, priority: p });
                  close();
                }}
              >
                <span className={cn("size-2 rounded-full", PRIORITY[p].dot)} />
                {PRIORITY[p].label}
              </MenuItem>
            ))
          }
        </Menu>
        <Menu
          label="Workspace"
          trigger={
            <>
              <Icon name="folder" size={14} />
              {ws?.name ?? "No workspace"}
            </>
          }
        >
          {(close) =>
            workspaces.map((w) => (
              <MenuItem
                key={w.id}
                selected={w.id === workspaceId}
                onSelect={() => {
                  setOverride({ ...override, workspaceId: w.id });
                  close();
                }}
              >
                <Icon name="folder" size={14} />
                {w.name}
              </MenuItem>
            ))
          }
        </Menu>
        <Menu
          label="Estimate"
          trigger={
            <>
              <Icon name="clock" size={14} />
              {fmtEstimate(estimate)}
            </>
          }
        >
          {(close) =>
            ESTIMATES.map((m) => (
              <MenuItem
                key={m}
                selected={m === estimate}
                onSelect={() => {
                  setOverride({ ...override, estimateMin: m });
                  close();
                }}
              >
                {fmtEstimate(m)}
              </MenuItem>
            ))
          }
        </Menu>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-line pt-3 sm:pl-[30px]">
        <label className="flex items-center gap-2.5">
          <Switch
            checked={block && canBlock}
            onCheckedChange={setBlock}
            label="Block on calendar"
          />
          <span className="text-label">Block on calendar</span>
        </label>
        <span className="text-caption text-fg-tertiary">
          {canBlock && dueAt && blockEnd
            ? `${format(dueAt, "EEE")} ${fmtRange(dueAt, blockEnd)} · ${busy ? "clashes with an event" : "free"}`
            : "Add a time to block it"}
        </span>
        <span className="ml-auto flex items-center gap-1.5 text-caption text-purple max-lg:hidden">
          <Icon name="sparkles" size={13} /> Dates and !priority are picked up as you type
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 text-label text-fg-secondary hover:text-fg max-lg:ml-auto"
        >
          Cancel <kbd className="rounded-xs bg-muted px-1.5 text-caption max-lg:hidden">Esc</kbd>
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={!parsed.title.trim()}
          className="inline-flex h-9 items-center gap-2 rounded-full bg-blue px-4 text-label font-medium text-white disabled:opacity-40"
        >
          Add task{" "}
          <span aria-hidden className="max-lg:hidden">
            ↵
          </span>
        </button>
      </div>
    </div>
  );
}

const fmtEstimate = (m: number) =>
  m >= 60 ? (m % 60 === 0 ? `${m / 60}h` : `${Math.floor(m / 60)}h ${m % 60}m`) : `${m}m`;

/** Chip that opens a dropdown. Escape closes only the menu, not the whole quick-add. */
function Menu({
  trigger,
  label,
  tone,
  children,
}: {
  trigger: React.ReactNode;
  label: string;
  tone?: "red" | "orange" | "blue";
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-label hover:bg-subtle data-[state=open]:ring-2 data-[state=open]:ring-blue/30",
            tone === "red"
              ? "border-transparent bg-red-tint text-red"
              : tone === "orange"
                ? "border-transparent bg-orange-tint text-[#c77700]"
                : tone === "blue"
                  ? "border-transparent bg-blue-tint text-blue"
                  : "border-line text-fg",
          )}
        >
          {trigger}
          <Icon name="chevron-down" size={12} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="min-w-[180px] p-1.5"
        onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
      >
        <div role="menu" aria-label={label} className="flex flex-col gap-0.5">
          {children(() => setOpen(false))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function MenuItem({
  children,
  selected,
  onSelect,
}: {
  children: React.ReactNode;
  selected?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={!!selected}
      onClick={onSelect}
      className={cn(
        "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-label hover:bg-subtle",
        selected && "bg-blue-tint text-blue hover:bg-blue-tint",
      )}
    >
      {children}
    </button>
  );
}
