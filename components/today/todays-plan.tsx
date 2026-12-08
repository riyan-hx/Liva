"use client";

import { differenceInMinutes, format, isSameDay } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { Avatar, Skeleton } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { EVENT_COLORS } from "@/lib/colors";
import { dt } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { useStore } from "@/lib/store";

/** Today's plan timeline (right rail): done, current (purple, time-left, pause), upcoming, meetings with Join. */
export function TodaysPlan() {
  const now = useNow(15000);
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
    <section aria-label="Today's plan" className="rounded-2xl border border-line bg-surface p-6">
      <header className="flex items-center justify-between">
        <h2 className="text-section">Today&apos;s plan</h2>
        <Link
          href="/planner"
          className="flex items-center gap-1 text-label text-fg-secondary hover:text-fg"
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
        <ol className="mt-4 flex flex-col gap-1">
          {today.map((e) => {
            const s = dt(e.start);
            const en = dt(e.end);
            const c = EVENT_COLORS[e.color];
            const past = en <= now;
            const current = s <= now && now < en;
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
                  "flex items-center gap-3 rounded-xl px-3 py-2.5",
                  current && "bg-purple-tint",
                )}
                aria-current={current ? "time" : undefined}
              >
                <div className="w-11 shrink-0 text-label leading-tight">
                  <div className={cn(past && "text-fg-tertiary")}>{format(s, "H:mm")}</div>
                  <div className="text-caption text-fg-tertiary">{format(en, "H:mm")}</div>
                </div>
                <span
                  className="h-9 w-[3px] shrink-0 rounded-full"
                  style={{ background: c.solid }}
                />
                <div className="min-w-0 flex-1">
                  <div
                    className={cn(
                      "text-label font-medium",
                      past && done && "text-fg-tertiary line-through",
                    )}
                  >
                    {e.title}
                  </div>
                  <div className="truncate text-caption text-fg-tertiary">{sub}</div>
                </div>
                {current && (
                  <>
                    <span className="flex items-center gap-1 text-caption font-medium text-purple">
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
                      className="inline-flex size-9 items-center justify-center rounded-full bg-inverse text-white"
                    >
                      <Icon
                        name={sess?.pausedAt || !sess ? "play" : "pause"}
                        size={16}
                        className="fill-white"
                      />
                    </button>
                  </>
                )}
                {!current && e.attendees && !past && (
                  <>
                    <div className="flex -space-x-1.5">
                      {e.attendees.map((a) => (
                        <Avatar
                          key={a.name}
                          initials={a.initials}
                          color={a.color}
                          size={24}
                          className="ring-2 ring-surface"
                        />
                      ))}
                    </div>
                    <a
                      href={e.joinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center rounded-full border border-line px-3 text-label hover:bg-subtle"
                    >
                      Join
                    </a>
                  </>
                )}
                {past && done && <Icon name="check-circle" size={20} className="text-green" />}
                {!current && !past && !e.attendees && (
                  <Icon name="more" size={16} className="text-fg-tertiary" />
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
