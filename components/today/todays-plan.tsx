"use client";

import { addDays, differenceInMinutes, format, isSameDay, isToday } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Avatar, Skeleton } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { EVENT_COLORS } from "@/lib/colors";
import { dt } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { useStore } from "@/lib/store";

/** Today's plan timeline (right rail): done, current (purple, time-left, pause), upcoming, meetings with Join. */
export function TodaysPlan() {
  const clock = useNow(15000);
  const [offset, setOffset] = useState(0);
  // Plan for any day: today follows the live clock, other days show the whole schedule.
  const now = offset === 0 ? clock : addDays(clock, offset);
  const viewingToday = offset === 0;
  const router = useRouter();
  const ready = useStore((s) => s.ready);
  const events = useStore((s) => s.events);
  const tasks = useStore((s) => s.tasks);
  const goals = useStore((s) => s.goals);
  const focus = useStore((s) => s.focus);
  const connected = useStore((s) => s.calendarConnected);
  const startFocus = useStore((s) => s.startFocus);
  const pause = useStore((s) => s.pauseFocus);
  const resume = useStore((s) => s.resumeFocus);
  const today = events
    .filter((e) => !e.allDay && !e.suggestedBy && isSameDay(dt(e.start), now))
    .sort((a, b) => +dt(a.start) - +dt(b.start));

  return (
    <section
      aria-label="Today's plan"
      className="flex flex-col gap-1 rounded-[20px] border border-line bg-surface px-6 py-[22px] shadow-card"
    >
      <header className="flex items-center justify-between pb-2.5">
        <div className="group/plan flex items-center gap-1">
          <h2 className="text-[16px] leading-[1.4] font-medium">
            {isToday(now) ? "Today's plan" : format(now, "EEE, MMM d")}
          </h2>
          <span className="flex items-center opacity-0 transition-opacity group-hover/plan:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => setOffset((o) => o - 1)}
              className="rounded-md p-1 text-fg-secondary hover:bg-muted"
            >
              <Icon name="chevron-left" size={14} />
            </button>
            <button
              type="button"
              aria-label="Next day"
              onClick={() => setOffset((o) => o + 1)}
              className="rounded-md p-1 text-fg-secondary hover:bg-muted"
            >
              <Icon name="chevron-right" size={14} />
            </button>
            {!viewingToday && (
              <button
                type="button"
                onClick={() => setOffset(0)}
                className="ml-1 rounded-full px-2 py-0.5 text-[12px] font-medium text-link hover:bg-muted"
              >
                Today
              </button>
            )}
          </span>
        </div>
        <Link
          href="/planner"
          className="flex items-center gap-1.5 text-[13px] leading-[1.4] font-medium tracking-[0.065px] text-fg-secondary hover:text-fg"
        >
          Open planner <Icon name="chevron-right" size={14} />
        </Link>
      </header>
      {!ready ? (
        <div className="mt-4 flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : !connected && today.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <p className="text-label font-medium">Calendar not connected</p>
          <Link
            href="/settings/integrations"
            className="mt-2 inline-block rounded-full bg-blue px-3 py-1.5 text-label-sm font-medium text-white"
          >
            Connect
          </Link>
        </div>
      ) : today.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <p className="text-label font-medium">Nothing scheduled today</p>
          <p className="mx-auto mt-2 max-w-[260px] text-caption text-fg-secondary">
            Drag a task onto the week, or connect Google Calendar.
          </p>
        </div>
      ) : (
        <ol className="flex flex-col gap-1">
          {today.map((e) => {
            const s = dt(e.start);
            const en = dt(e.end);
            const c = EVENT_COLORS[e.color];
            const past = offset < 0 || (viewingToday && en <= now);
            const current = viewingToday && s <= now && now < en;
            const task = tasks.find((t) => t.id === e.taskId);
            const done =
              past &&
              !e.missed &&
              (e.kind === "task_block" || e.kind === "focus") &&
              (task ? task.status === "done" : true);
            const sess = focus.find((f) => f.eventId === e.id && !f.endedAt);
            const goal = goals.find((g) => g.id === e.goalId);
            const sub = e.attendees
              ? e.attendees.map((a) => a.name).join(" · ")
              : goal
                ? goal.title.replace(/^Launch Lumid /, "").replace(/^Validate with.*/, "Validation")
                : e.kind === "meeting"
                  ? "Meeting"
                  : e.kind === "personal"
                    ? "Personal"
                    : "Admin";
            return (
              <li
                key={e.id}
                className={cn(
                  "flex items-center gap-3.5 rounded-[14px] p-3",
                  current && "bg-purple-tint",
                )}
                aria-current={current ? "time" : undefined}
              >
                <div className="w-11 shrink-0 leading-[1.4]">
                  <div className={cn("text-[13px] font-medium", past && "text-fg-tertiary")}>
                    {format(s, "H:mm")}
                  </div>
                  <div className="text-[12px] tracking-[0.06px] text-fg-tertiary">
                    {format(en, "H:mm")}
                  </div>
                </div>
                <span
                  className="h-9 w-[3px] shrink-0 rounded-[2px]"
                  style={{ background: c.solid }}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]">
                  <div
                    className={cn(
                      "text-[14px] font-medium",
                      past && done && "text-fg-tertiary line-through",
                    )}
                  >
                    {e.title}
                  </div>
                  <div className="truncate text-[12px] tracking-[0.06px] text-fg-secondary">
                    {sub}
                  </div>
                </div>
                {current && (
                  <>
                    <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] leading-[1.4] font-medium tracking-[0.06px] text-purple">
                      <span className="size-1.5 rounded-full bg-purple" />
                      {differenceInMinutes(en, now)}m left
                    </span>
                    <button
                      type="button"
                      aria-label={
                        sess ? (sess.pausedAt ? "Resume focus" : "Pause focus") : "Start focus"
                      }
                      onClick={() => {
                        if (!sess) {
                          startFocus({
                            eventId: e.id,
                            taskId: e.taskId,
                            title: e.title,
                            plannedMin: differenceInMinutes(en, s),
                          });
                          router.push(`/focus/${e.id}`);
                        } else if (sess.pausedAt) resume(sess.id);
                        else pause(sess.id);
                      }}
                      className="inline-flex size-8 items-center justify-center rounded-full bg-inverse text-white"
                    >
                      <Icon
                        name={sess?.pausedAt || !sess ? "play" : "pause"}
                        size={14}
                        className="fill-white"
                      />
                    </button>
                  </>
                )}
                {!current && e.attendees && !past && (
                  <>
                    <div className="flex -space-x-2">
                      {e.attendees.map((a) => (
                        <Avatar
                          key={a.name}
                          initials={a.initials}
                          color={a.color}
                          size={26}
                          className="ring-2 ring-surface"
                        />
                      ))}
                    </div>
                    <a
                      href={e.joinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center rounded-full border border-line px-3.5 py-[7px] text-[13px] leading-[1.4] font-medium hover:bg-subtle"
                    >
                      Join
                    </a>
                  </>
                )}
                {past && done && <Icon name="check-circle" size={20} className="text-green" />}
                {!current && !past && !e.attendees && (
                  <Icon name="more" size={18} className="text-fg-tertiary" />
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
