"use client";

import { format, isSameDay } from "date-fns";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo } from "react";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { EVENT_COLORS } from "@/lib/colors";
import { dt, fmtRange } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { useStore } from "@/lib/store";

function mmss(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

const pill =
  "flex cursor-pointer items-center justify-center rounded-full bg-white px-5 py-[11px] text-[14px] leading-[1.4] font-medium text-fg";

/** Focus mode (Figma 03 · 7:2964). `eventId` is a calendar event id, or "quick" for an ad-hoc session. */
function FocusPageInner() {
  const { eventId } = useParams<{ eventId: string }>();
  const router = useRouter();
  const now = useNow(1000);
  const ready = useStore((s) => s.ready);
  const events = useStore((s) => s.events);
  const tasks = useStore((s) => s.tasks);
  const goals = useStore((s) => s.goals);
  const focus = useStore((s) => s.focus);
  const streak = useStore((s) => s.streak);
  const start = useStore((s) => s.startFocus);
  const pause = useStore((s) => s.pauseFocus);
  const resume = useStore((s) => s.resumeFocus);
  const stop = useStore((s) => s.stopFocus);
  const toggleDone = useStore((s) => s.toggleDone);
  const toast = useStore((s) => s.toast);

  const event = events.find((e) => e.id === eventId);
  const session = focus.find(
    (f) => !f.endedAt && (f.eventId === eventId || (eventId === "quick" && !f.eventId)),
  );
  const task = tasks.find((t) => t.id === (session?.taskId ?? event?.taskId));
  const goal = goals.find((g) => g.id === (event?.goalId ?? task?.goalId));

  useEffect(() => {
    if (!ready || session) return;
    const planned = event ? Math.round((+dt(event.end) - +dt(event.start)) / 60000) : 25;
    start({
      eventId: event?.id,
      taskId: event?.taskId,
      title: event?.title ?? "Focus session",
      plannedMin: planned,
    });
  }, [ready, session, event, start]);

  const { left, elapsed } = useMemo(() => {
    if (!session) return { left: 0, elapsed: 0 };
    const ref = session.pausedAt ? dt(session.pausedAt) : now;
    const el = +ref - +dt(session.startedAt) - session.pausedMs;
    return { left: session.plannedMin * 60000 - el, elapsed: el };
  }, [session, now]);

  // Session checklist: open work for the same goal due today (falls back to the block's own task).
  const checklist = useMemo(() => {
    const related = tasks.filter(
      (t) =>
        !t.needsDecision &&
        ((goal && t.goalId === goal.id && t.dueAt && isSameDay(dt(t.dueAt), now)) ||
          t.id === task?.id),
    );
    return related.slice(0, 4);
  }, [tasks, goal, task, now]);

  const next = useMemo(
    () =>
      events
        .filter(
          (e) =>
            !e.allDay && e.id !== event?.id && dt(e.start) > now && isSameDay(dt(e.start), now),
        )
        .sort((a, b) => +dt(a.start) - +dt(b.start))[0],
    [events, event, now],
  );

  if (!ready || !session) return <div className="min-h-screen" aria-busy="true" />;
  const paused = !!session.pausedAt;
  const progress = Math.min(1, Math.max(0, elapsed / (session.plannedMin * 60000)));
  const dot = goal ? EVENT_COLORS[goal.color].solid : "#af52de";
  const finish = (completed: boolean) => {
    stop(session.id, completed);
    if (completed && task && task.status !== "done") toggleDone(task.id);
    toast(completed ? `Nice work — streak ${streak.days + 1}` : "Session ended");
    router.push("/today");
  };
  const range = event ? fmtRange(dt(event.start), dt(event.end)) : `${session.plannedMin} min`;

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-[22px] px-6">
      <Link
        href="/today"
        className="absolute top-[max(env(safe-area-inset-top),24px)] left-6 flex items-center gap-1.5 text-[13px] text-[#8e8e93] hover:text-white"
      >
        <Icon name="chevron-left" size={14} /> Exit focus
      </Link>

      <div className="flex items-center gap-2 rounded-full bg-[#3a3a3c] px-[14px] py-[7px]">
        <span className="size-2 rounded-full" style={{ background: dot }} />
        <span className="text-[13px] font-medium">
          {paused ? "Paused" : "Deep work"}
          {goal ? ` · ${goal.title}` : ""}
        </span>
      </div>

      <h1 className="text-center text-[26px] font-medium sm:text-[34px]">
        {task?.title ?? session.title}
      </h1>

      <div
        role="timer"
        aria-live="off"
        className="text-[88px] leading-none font-medium tabular-nums sm:text-[120px]"
      >
        {left < 0 ? `+${mmss(-left)}` : mmss(left)}
      </div>

      <div
        className="h-1.5 w-[520px] max-w-full overflow-hidden rounded-[3px] bg-[#3a3a3c]"
        role="progressbar"
        aria-valuenow={Math.round(progress * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-[3px] bg-[#af52de]"
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <p className="text-[14px] text-[#8e8e93]">
        {range}
        {event && ` · ends ${format(dt(event.end), "h:mm")}`} ·{" "}
        {Math.floor(Math.max(0, elapsed) / 60000)}m done
      </p>

      {checklist.length > 0 && (
        <ul
          aria-label="Session checklist"
          className="flex w-[520px] max-w-full flex-col gap-2.5 rounded-[14px] bg-[#2c2c2e] px-5 py-[18px]"
        >
          {checklist.map((t) => {
            const done = t.status === "done";
            return (
              <li key={t.id}>
                <button
                  type="button"
                  aria-pressed={done}
                  onClick={() => toggleDone(t.id)}
                  className="flex items-center gap-2.5 text-left"
                >
                  <span
                    className={cn(
                      "size-4 shrink-0 rounded-full",
                      done ? "bg-[#af52de]" : "border-[1.5px] border-[#8e8e93]",
                    )}
                  />
                  <span
                    className={cn(
                      "text-[14px] font-medium",
                      done ? "text-[#8e8e93]" : "text-white",
                    )}
                  >
                    {t.title}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex gap-2.5">
        <button
          type="button"
          className={cn(pill, "border border-line")}
          onClick={() => (paused ? resume(session.id) : pause(session.id))}
        >
          {paused ? "Resume" : "Pause"}
        </button>
        <button type="button" className={pill} onClick={() => finish(progress >= 0.5)}>
          End session
        </button>
      </div>

      <p className="flex items-center gap-2 text-[12px] text-[#8e8e93]">
        <Icon name="shield" size={14} />
        Blocking Slack, X, Instagram
        {next && ` · Next: ${next.title} at ${format(dt(next.start), "H:mm")}`}
      </p>
    </main>
  );
}

export default function FocusPage() {
  return (
    <Suspense>
      <FocusPageInner />
    </Suspense>
  );
}
