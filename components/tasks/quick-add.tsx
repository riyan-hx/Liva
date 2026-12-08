"use client";

import { addMinutes, format } from "date-fns";
import { useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { PRIORITY } from "@/components/ui/chips";
import { Switch } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { fmtRange, isSameDay } from "@/lib/dates";
import { parseQuickAdd, type TokenKind } from "@/lib/quickadd";
import { overlaps } from "@/lib/slots";
import { useStore } from "@/lib/store";
import type { Priority } from "@/lib/types";

const PRIORITIES: Priority[] = ["high", "medium", "low", "none"];
const ESTIMATES = [15, 30, 45, 60, 90, 120];

/** Quick-add (Figma 1:973 §1). Natural language is parsed as you type; recognised tokens turn blue. */
export function QuickAdd({
  onClose,
  autoFocus = true,
}: {
  onClose: () => void;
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
  }>({});
  const [block, setBlock] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const parsed = useMemo(
    () => parseQuickAdd(text, { now: new Date(), workspaces, goals }),
    [text, workspaces, goals],
  );
  const priority = override.priority ?? parsed.priority ?? "none";
  const workspaceId =
    override.workspaceId ??
    parsed.workspaceId ??
    (wsFilter === "all" ? workspaces[0].id : wsFilter);
  const estimate = override.estimateMin ?? parsed.estimateMin ?? 30;
  const ws = workspaces.find((w) => w.id === workspaceId)!;
  const canBlock = !!parsed.dueAt && parsed.dueHasTime;
  const blockEnd = parsed.dueAt ? addMinutes(parsed.dueAt, estimate) : null;
  const busy = parsed.dueAt && blockEnd ? overlaps(events, parsed.dueAt, blockEnd) : false;

  const submit = () => {
    const title = parsed.title.trim();
    if (!title) return;
    const t = addTask({
      title,
      workspaceId,
      goalId: parsed.goalId,
      priority,
      estimateMin: parsed.estimateMin ?? override.estimateMin,
      dueAt: parsed.dueAt?.toISOString(),
      dueHasTime: parsed.dueHasTime,
    });
    if (block && canBlock && parsed.dueAt) blockTask(t.id, parsed.dueAt, estimate);
    toast(`Added “${title}”`);
    onClose();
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

  const dueLabel = parsed.dueAt
    ? // eslint-disable-next-line react-hooks/purity
      `${isSameDay(parsed.dueAt, new Date()) ? "Today" : isSameDay(parsed.dueAt, new Date(Date.now() + 864e5)) ? "Tomorrow" : format(parsed.dueAt, "EEE, MMM d")}${parsed.dueHasTime ? ` · ${format(parsed.dueAt, "h:mm a")}` : ""}`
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
        <Chip active={!!parsed.dueAt} tone="blue" icon="calendar">
          {dueLabel}
        </Chip>
        <Cycle
          label="Priority"
          tone={priority === "high" ? "red" : priority === "medium" ? "orange" : "gray"}
          onClick={() =>
            setOverride({
              ...override,
              priority: PRIORITIES[(PRIORITIES.indexOf(priority) + 1) % 4],
            })
          }
        >
          <span className={cn("size-1.5 rounded-full", PRIORITY[priority].dot)} />
          {PRIORITY[priority].label}
        </Cycle>
        <Cycle
          label="Workspace"
          onClick={() => {
            const k = workspaces.findIndex((w) => w.id === workspaceId);
            setOverride({ ...override, workspaceId: workspaces[(k + 1) % workspaces.length].id });
          }}
        >
          <Icon name="folder" size={14} />
          {ws.name}
        </Cycle>
        <Cycle
          label="Estimate"
          onClick={() =>
            setOverride({
              ...override,
              estimateMin: ESTIMATES[(ESTIMATES.indexOf(estimate) + 1) % ESTIMATES.length] ?? 30,
            })
          }
        >
          <Icon name="clock" size={14} />
          {estimate >= 60 && estimate % 60 === 0 ? `${estimate / 60}h` : `${estimate}m`}
        </Cycle>
      </div>
      <div className="mt-4 flex items-center gap-4 border-t border-line pt-3 pl-[30px]">
        <label className="flex items-center gap-2.5">
          <Switch
            checked={block && canBlock}
            onCheckedChange={setBlock}
            label="Block on calendar"
          />
          <span className="text-label">Block on calendar</span>
        </label>
        <span className="text-caption text-fg-tertiary">
          {canBlock && parsed.dueAt && blockEnd
            ? `${format(parsed.dueAt, "EEE")} ${fmtRange(parsed.dueAt, blockEnd)} · ${busy ? "clashes with an event" : "free"}`
            : "Add a time to block it"}
        </span>
        <span className="ml-auto flex items-center gap-1.5 text-caption text-purple">
          <Icon name="sparkles" size={13} /> Dates and !priority are picked up as you type
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 text-label text-fg-secondary hover:text-fg"
        >
          Cancel <kbd className="rounded-xs bg-muted px-1.5 text-caption">Esc</kbd>
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={!parsed.title.trim()}
          className="inline-flex h-9 items-center gap-2 rounded-full bg-blue px-4 text-label font-medium text-white disabled:opacity-40"
        >
          Add task <span aria-hidden>↵</span>
        </button>
      </div>
    </div>
  );
}

function Chip({
  children,
  active,
  tone,
  icon,
}: {
  children: React.ReactNode;
  active: boolean;
  tone: "blue";
  icon: "calendar";
}) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-label",
        active && tone === "blue"
          ? "bg-blue-tint text-blue"
          : "border border-line text-fg-secondary",
      )}
    >
      <Icon name={icon} size={14} />
      {children}
    </span>
  );
}

function Cycle({
  children,
  onClick,
  label,
  tone,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  tone?: "red" | "orange" | "gray";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: click to change`}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-label hover:bg-subtle",
        tone === "red"
          ? "border-transparent bg-red-tint text-red"
          : tone === "orange"
            ? "border-transparent bg-orange-tint text-[#c77700]"
            : "border-line text-fg",
      )}
    >
      {children}
      <Icon name="chevron-down" size={12} />
    </button>
  );
}
