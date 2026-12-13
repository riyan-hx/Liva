"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { dt, fmtTime } from "@/lib/dates";
import { useStore } from "@/lib/store";
import { useUI } from "@/lib/ui";

const item =
  "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left outline-none data-[selected=true]:bg-blue-tint";

/** ⌘K palette: Ask Coach, actions, jump-to and live search over tasks, notes, events and threads. */
export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const setOpen = useUI((s) => s.setPalette);
  const setQuickAdd = useUI((s) => s.setQuickAdd);
  const router = useRouter();
  const [q, setQ] = useState("");
  const tasks = useStore((s) => s.tasks);
  const notes = useStore((s) => s.notes);
  const events = useStore((s) => s.events);
  const threads = useStore((s) => s.threads);
  const newThread = useStore((s) => s.newThread);
  const send = useStore((s) => s.sendCoachMessage);
  const startFocus = useStore((s) => s.startFocus);

  const go = (path: string) => {
    setOpen(false);
    router.push(path);
  };
  const query = q.trim().toLowerCase();
  const found = useMemo(() => {
    if (!query)
      return {
        tasks: tasks.filter((t) => t.status !== "done").slice(0, 3),
        notes: [],
        events: [],
        threads: [],
      };
    const m = (s: string) => s.toLowerCase().includes(query);
    return {
      tasks: tasks.filter((t) => m(t.title)).slice(0, 5),
      notes: notes
        .filter((n) => m(n.title) || (n.transcript ?? []).some((x) => m(x.text)) || m(n.body ?? ""))
        .slice(0, 4),
      events: events.filter((e) => m(e.title)).slice(0, 4),
      threads: threads.filter((t) => m(t.title)).slice(0, 3),
    };
  }, [query, tasks, notes, events, threads]);
  const nextBlock = events
    .filter((e) => e.kind === "focus" && dt(e.end) > new Date())
    .sort((a, b) => +dt(a.start) - +dt(b.start))[0];

  const ask = (text: string) => {
    const th = newThread(text.slice(0, 48));
    send(th.id, text);
    go(`/coach?thread=${th.id}`);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQ("");
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[max(env(safe-area-inset-top),12px)] left-1/2 z-50 w-[min(640px,calc(100vw-16px))] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface shadow-popover outline-none sm:top-[10vh]"
        >
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <Command label="Command palette" shouldFilter={false}>
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <Icon name="search" size={18} className="text-fg-secondary" />
              <Command.Input
                value={q}
                onValueChange={setQ}
                placeholder="Search tasks, notes, events — or ask your coach"
                className="flex-1 bg-transparent text-[16px] outline-none placeholder:text-fg-tertiary"
              />
              <kbd className="rounded-xs bg-muted px-1.5 text-caption text-fg-secondary">esc</kbd>
            </div>
            <Command.List className="max-h-[60vh] overflow-y-auto p-2">
              <Command.Empty className="px-4 py-6 text-center text-label text-fg-secondary">
                No results. Press Enter to ask Coach.
              </Command.Empty>
              {query && (
                <Group heading="Ask coach">
                  <Command.Item value={`ask ${query}`} onSelect={() => ask(q)} className={item}>
                    <Tile icon="sparkles" tone="purple" />
                    <span className="flex-1">
                      <span className="block text-label font-medium text-blue">
                        Ask Coach: “{q}”
                      </span>
                      <span className="block text-caption text-fg-tertiary">
                        Uses calendar, goals and notes
                      </span>
                    </span>
                    <kbd className="rounded-xs bg-muted px-1.5 text-caption">⌘↵</kbd>
                  </Command.Item>
                </Group>
              )}
              <Group heading="Actions">
                <Row
                  icon="plus"
                  title="New task"
                  sub="Quick-add with natural language"
                  k="N"
                  onSelect={() => {
                    setOpen(false);
                    setQuickAdd(true);
                  }}
                />
                <Row
                  icon="mic"
                  title="Capture a voice idea"
                  sub="Auto-transcribed and sorted"
                  k="V"
                  onSelect={() => go("/notes?record=1")}
                />
                <Row
                  icon="focus"
                  title="Start focus session"
                  sub={
                    nextBlock ? `Next block: ${nextBlock.title}` : "Pick a block from the planner"
                  }
                  k="F"
                  onSelect={() => {
                    if (!nextBlock) return go("/planner");
                    startFocus({
                      eventId: nextBlock.id,
                      taskId: nextBlock.taskId,
                      title: nextBlock.title,
                      plannedMin: Math.round((+dt(nextBlock.end) - +dt(nextBlock.start)) / 60000),
                    });
                    go(`/focus/${nextBlock.id}`);
                  }}
                />
              </Group>
              <Group heading="Jump to">
                <Row
                  icon="calendar"
                  title={`Planner · ${format(new Date(), "EEEE, MMM d")}`}
                  sub={`${events.filter((e) => !e.allDay && new Date(e.start).toDateString() === new Date().toDateString()).length} events today`}
                  k="G P"
                  onSelect={() => go("/planner")}
                />
                <Row
                  icon="dashboard"
                  title="Today"
                  sub="To-Do, plan and decisions"
                  k="G T"
                  onSelect={() => go("/today")}
                />
                <Row
                  icon="target"
                  title="Goals"
                  sub="Season at a glance"
                  k="G G"
                  onSelect={() => go("/goals")}
                />
                <Row
                  icon="check"
                  title="History"
                  sub={`${tasks.filter((t) => t.status === "done").length} finished tasks`}
                  onSelect={() => go("/today/completed")}
                />
                <Row
                  icon="settings"
                  title="Settings"
                  sub="Planning, coach, privacy"
                  onSelect={() => go("/settings/planning")}
                />
              </Group>
              {found.tasks.length > 0 && (
                <Group heading="Tasks">
                  {found.tasks.map((t) => (
                    <Row
                      key={t.id}
                      icon="check"
                      title={t.title}
                      sub={`${t.projectLabel ?? ""}${t.projectLabel ? " · " : ""}${t.dueAt ? format(dt(t.dueAt), "EEE h:mm a").replace(" 12:00 AM", "") : "No date"}`}
                      onSelect={() => go("/today")}
                    />
                  ))}
                </Group>
              )}
              {found.notes.length > 0 && (
                <Group heading="Notes">
                  {found.notes.map((n) => (
                    <Row
                      key={n.id}
                      icon="book"
                      title={n.title}
                      sub={format(dt(n.createdAt), "EEE, MMM d")}
                      onSelect={() => go(`/notes?id=${n.id}`)}
                    />
                  ))}
                </Group>
              )}
              {found.events.length > 0 && (
                <Group heading="Events">
                  {found.events.map((e) => (
                    <Row
                      key={e.id}
                      icon="calendar"
                      title={e.title}
                      sub={`${format(dt(e.start), "EEE, MMM d")} · ${fmtTime(dt(e.start))}`}
                      onSelect={() => go("/planner")}
                    />
                  ))}
                </Group>
              )}
              {found.threads.length > 0 && (
                <Group heading="Coach threads">
                  {found.threads.map((t) => (
                    <Row
                      key={t.id}
                      icon="message"
                      title={t.title}
                      onSelect={() => go(`/coach?thread=${t.id}`)}
                    />
                  ))}
                </Group>
              )}
            </Command.List>
            <div className="flex gap-4 border-t border-line bg-canvas px-5 py-2.5 text-caption text-fg-tertiary">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>⌘↵ Ask Coach</span>
            </div>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Group({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <Command.Group
      heading={heading}
      className="mb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:tracking-[0.4px] [&_[cmdk-group-heading]]:text-fg-tertiary [&_[cmdk-group-heading]]:uppercase"
    >
      {children}
    </Command.Group>
  );
}

function Tile({ icon, tone }: { icon: IconName; tone?: "purple" }) {
  return (
    <span
      className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tone === "purple" ? "bg-purple-tint text-purple" : "bg-subtle"}`}
    >
      <Icon name={icon} size={16} />
    </span>
  );
}

function Row({
  icon,
  title,
  sub,
  k,
  onSelect,
}: {
  icon: IconName;
  title: string;
  sub?: string;
  k?: string;
  onSelect: () => void;
}) {
  return (
    <Command.Item value={`${title} ${sub ?? ""}`} onSelect={onSelect} className={item}>
      <Tile icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-label font-medium">{title}</span>
        {sub && <span className="block truncate text-caption text-fg-tertiary">{sub}</span>}
      </span>
      {k && <kbd className="rounded-xs bg-muted px-1.5 text-caption text-fg-secondary">{k}</kbd>}
    </Command.Item>
  );
}
