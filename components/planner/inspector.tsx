"use client";

import { isSameDay } from "date-fns";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { MiniMonth } from "@/components/ui/date-picker";
import { TaskCheckbox } from "@/components/ui/controls";
import { dt, fmtRange } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { findSlots } from "@/lib/slots";
import { useStore } from "@/lib/store";

/** Planner right rail: mini month, today's tasks, Inbox capture, suggested free slots. */
export function PlannerInspector({ onPickDay }: { onPickDay: (d: Date) => void }) {
  const now = useNow(60000);
  const tasks = useStore((s) => s.tasks);
  const events = useStore((s) => s.events);
  const settings = useStore((s) => s.settings);
  const toggleDone = useStore((s) => s.toggleDone);
  const addTask = useStore((s) => s.addTask);
  const blockTask = useStore((s) => s.blockTask);
  const toast = useStore((s) => s.toast);
  const [text, setText] = useState("");

  const today = useMemo(
    () => tasks.filter((t) => !t.needsDecision && t.dueAt && isSameDay(dt(t.dueAt), now)),
    [tasks, now],
  );
  const doneCount = today.filter((t) => t.status === "done").length;
  const inbox = tasks.filter((t) => t.bucket === "inbox" && t.status !== "done");
  const slots = useMemo(
    () => findSlots({ events, durationMin: 60, now, shutdownTime: settings.shutdownTime, days: 3 }),
    [events, now, settings.shutdownTime],
  );

  const capture = () => {
    const title = text.trim();
    if (!title) return;
    addTask({ title, bucket: "inbox" });
    setText("");
    toast("Captured to Inbox");
  };
  const schedule = (id: string, start: Date) => {
    const ev = blockTask(id, start, 60);
    if (ev) toast("Scheduled on your calendar");
  };

  return (
    <aside
      aria-label="Planner inspector"
      className="flex w-full shrink-0 flex-col gap-6 xl:w-[300px]"
    >
      <div className="rounded-2xl border border-line bg-surface p-4">
        <MiniMonth value={now} onSelect={onPickDay} weekStartsOn={settings.weekStartsOn} />
      </div>

      <section>
        <h3 className="mb-3 flex items-center justify-between text-label font-medium">
          Today
          <span className="text-caption font-normal text-fg-tertiary">
            {doneCount} of {today.length}
          </span>
        </h3>
        <ul className="flex flex-col gap-1">
          {today.length === 0 && (
            <li className="text-caption text-fg-tertiary">Nothing due today.</li>
          )}
          {today.map((t) => (
            <li key={t.id} className="flex items-center gap-2.5 rounded-lg px-1 py-1.5">
              <TaskCheckbox
                checked={t.status === "done"}
                onChange={() => toggleDone(t.id)}
                label={t.title}
              />
              <span
                className={
                  t.status === "done" ? "text-label text-fg-tertiary line-through" : "text-label"
                }
              >
                {t.title}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-label font-medium">
          Inbox <span className="font-normal text-fg-tertiary">· Ideas &amp; someday</span>
        </h3>
        <label className="mt-3 flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3">
          <Icon name="plus" size={14} className="text-fg-tertiary" />
          <input
            aria-label="Capture to Inbox"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && capture()}
            placeholder="Capture an idea…"
            className="w-full bg-transparent text-label outline-none placeholder:text-fg-tertiary"
          />
        </label>
        <ul className="mt-2 flex flex-col gap-1">
          {inbox.map((t) => (
            <li
              key={t.id}
              className="group flex items-center gap-2 rounded-lg px-1 py-1.5 text-label"
            >
              <span className="flex-1 truncate">{t.title}</span>
              <button
                type="button"
                className="rounded-full bg-blue-tint px-2.5 py-1 text-caption font-medium text-blue opacity-0 group-hover:opacity-100 focus:opacity-100"
                onClick={() => schedule(t.id, slots[0]?.start ?? now)}
              >
                Schedule
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-3 text-label font-medium">Free time</h3>
        {slots.length === 0 && (
          <p className="text-caption text-fg-tertiary">No free hour in the next 3 days.</p>
        )}
        <ul className="flex flex-col gap-2">
          {slots.map((s) => (
            <li
              key={s.start.toISOString()}
              className="rounded-xl border border-line bg-surface p-3"
            >
              <div className="text-caption font-medium text-blue">{s.label}</div>
              <div className="mt-0.5 text-label">{fmtRange(s.start, s.end)}</div>
              <button
                type="button"
                onClick={() => {
                  const ev = addTask({
                    title: "Focus block",
                    estimateMin: 60,
                    bucket: "scheduled",
                  });
                  schedule(ev.id, s.start);
                }}
                className="mt-2 text-caption font-medium text-fg-secondary hover:text-fg"
              >
                Block it
              </button>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
