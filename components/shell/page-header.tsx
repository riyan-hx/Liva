"use client";

import { Icon } from "@/components/icons";
import { Button, Kbd } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDecisionTasks } from "@/components/tasks/decision-list";
import { nextShutdown } from "@/lib/rollover";
import { useStore } from "@/lib/store";
import { useUI } from "@/lib/ui";
import { format } from "date-fns";

export function SearchPill() {
  const setPalette = useUI((s) => s.setPalette);
  return (
    <button
      type="button"
      onClick={() => setPalette(true)}
      className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2.5 text-[13px] leading-[1.4] font-medium tracking-[0.065px] text-fg-tertiary hover:border-line-strong"
    >
      <Icon name="search" size={16} className="text-fg-secondary" />
      <span className="text-left">Search or ask your coach…</span>
      <span className="h-px w-10" aria-hidden />
      <Kbd>⌘K</Kbd>
    </button>
  );
}

export function NotificationsBell() {
  const decisions = useDecisionTasks();
  const settings = useStore((s) => s.settings);
  const tasks = useStore((s) => s.tasks);
  const now = new Date();
  const unfinished = tasks.filter(
    (t) =>
      t.status !== "done" &&
      t.bucket === "scheduled" &&
      t.dueAt &&
      new Date(t.dueAt) <= new Date(new Date().setHours(23, 59, 59)),
  ).length;
  const items = [
    unfinished > 0 &&
      settings.notifications.shutdownReminder &&
      `${unfinished} unfinished task${unfinished > 1 ? "s" : ""} roll to tomorrow at ${format(nextShutdown(now, settings.shutdownTime), "h a")}`,
    decisions.length > 0 &&
      `${decisions.length} task${decisions.length > 1 ? "s" : ""} need a decision`,
  ].filter(Boolean) as string[];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Notifications${items.length ? ` (${items.length})` : ""}`}
          className="relative inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface hover:border-line-strong"
        >
          <Icon name="bell" size={18} />
          {items.length > 0 && (
            <span className="absolute top-2.5 right-3 size-2 rounded-full bg-red" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px]">
        <h3 className="mb-2 text-section">Notifications</h3>
        {items.length === 0 ? (
          <p className="text-label text-fg-secondary">You&apos;re all caught up.</p>
        ) : (
          items.map((i) => (
            <p key={i} className="border-t border-line py-2 text-label first:border-0">
              {i}
            </p>
          ))
        )}
      </PopoverContent>
    </Popover>
  );
}

export function NewTaskButton() {
  const setQuickAdd = useUI((s) => s.setQuickAdd);
  return (
    <Button
      variant="primary"
      pill
      onClick={() => setQuickAdd(true)}
      className="h-auto bg-[#009dff] px-5 py-[11px] text-[14px] leading-[1.4] hover:bg-[#008ae6]"
    >
      New task
    </Button>
  );
}
