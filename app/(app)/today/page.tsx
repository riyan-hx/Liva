"use client";

import { addDays, endOfWeek, startOfWeek } from "date-fns";
import Link from "next/link";
import { useMemo } from "react";
import { CalendarPanel } from "@/components/calendar/calendar-panel";
import { Icon } from "@/components/icons";
import { NewTaskButton, NotificationsBell, SearchPill } from "@/components/shell/page-header";
import { DecisionPanel } from "@/components/tasks/decision-list";
import { TodoCard } from "@/components/tasks/todo-card";
import { TodaysPlan } from "@/components/today/todays-plan";
import { Button } from "@/components/ui/button";
import { dt, format, isSameDay } from "@/lib/dates";
import { findClashes } from "@/lib/coach";
import { useNow } from "@/lib/hooks";
import { useStore } from "@/lib/store";

function greeting(h: number) {
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function TodayPage() {
  const now = useNow();
  const name = useStore((s) => s.settings.name);
  const events = useStore((s) => s.events);
  const first = name.split(" ")[0];
  const focusMin = useMemo(
    () =>
      events
        .filter((e) => e.kind === "focus" && !e.allDay && isSameDay(dt(e.start), now))
        .reduce((m, e) => m + (+dt(e.end) - +dt(e.start)) / 60000, 0),
    [events, now],
  );
  const h = Math.floor(focusMin / 60);
  const m = Math.round(focusMin % 60);

  return (
    <div className="mx-auto max-w-[1480px] px-4 pt-5 pb-8 sm:px-6 lg:px-9 lg:pt-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-3">
          <h1 className="text-[26px] leading-[1.12] font-medium tracking-[-0.65px] sm:text-[34px] sm:tracking-[-0.85px]">
            {greeting(now.getHours())}, {first}.
          </h1>
          <div className="flex flex-wrap gap-2.5">
            <span className="rounded-full bg-[#d3ebff] px-4 py-2 text-[12px] leading-[1.4] text-[#0040ca]">
              {format(now, "EEEE, MMM d")}
            </span>
            <span className="rounded-full bg-[#fbd3ff] px-4 py-2 text-[12px] leading-[1.4] text-[#ca00af]">
              {focusMin > 0
                ? `${h > 0 ? `${h}h ` : ""}${m > 0 ? `${m}m ` : ""}of deep work planned`
                    .replace("  ", " ")
                    .trim()
                : "No focus blocks planned yet"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2.5 max-sm:w-full max-sm:justify-end">
          <span className="hidden lg:block">
            <SearchPill />
          </span>
          <NotificationsBell />
          <NewTaskButton />
        </div>
      </header>

      <div className="mt-5 grid grid-cols-1 items-start gap-6 min-[1600px]:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <TodoCard />
          <div className="mt-5">
            <CalendarPanel height={440}>
              <CoachBanner />
            </CalendarPanel>
          </div>
        </div>
        <aside className="flex min-w-0 flex-col gap-6">
          <TodaysPlan />
          <DecisionPanel />
        </aside>
      </div>
    </div>
  );
}

export function CoachBanner() {
  const dismissed = useStore((s) => s.coachBannerDismissed);
  const dismiss = useStore((s) => s.dismissCoachBanner);
  const events = useStore((s) => s.events);
  const goals = useStore((s) => s.goals);
  const toast = useStore((s) => s.toast);
  const now = useNow(60000);
  const stats = useMemo(() => {
    const ws = startOfWeek(now, { weekStartsOn: 1 });
    const we = endOfWeek(now, { weekStartsOn: 1 });
    const week = events.filter((e) => !e.allDay && dt(e.start) >= ws && dt(e.start) <= we);
    const protectedH = Math.round(
      week
        .filter((e) => e.protected)
        .reduce((m, e) => m + (+dt(e.end) - +dt(e.start)) / 3600000, 0),
    );
    const clashes = Array.from(
      { length: 7 },
      (_, i) => findClashes(events, addDays(ws, i)).length,
    ).reduce((a, b) => a + b, 0);
    const added = week.filter((e) => e.kind === "task_block").length;
    return {
      protectedH,
      added,
      moved: Math.min(2, added),
      strength: Math.max(40, 96 - clashes * 9 - (goals.length ? 0 : 5)),
    };
  }, [events, goals, now]);
  if (dismissed) return null;
  return (
    <div className="mb-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-xl border border-line bg-surface/70 px-3 py-2">
      <Icon name="sparkles" size={15} className="text-blue" />
      <span className="text-[13px] font-medium">Coach drafted your week</span>
      <span className="text-[12px] text-fg-secondary">
        {stats.protectedH}h protected for Evo v1 · {stats.added} added · {stats.moved} moved · plan
        strength {stats.strength}
      </span>
      <span className="ml-auto flex items-center gap-2">
        <Link
          href="/planner"
          className="rounded-full px-3.5 py-[7px] text-[13px] leading-[1.4] font-medium hover:bg-subtle"
        >
          Review
        </Link>
        <Button
          variant="inverse"
          className="h-auto px-3.5 py-[7px] text-[13px] leading-[1.4]"
          size="sm"
          pill
          onClick={() => {
            dismiss();
            toast("Plan kept");
          }}
        >
          Keep plan
        </Button>
      </span>
    </div>
  );
}
