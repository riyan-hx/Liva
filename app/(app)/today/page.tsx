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
    <div className="mx-auto grid max-w-[1480px] grid-cols-[minmax(0,1fr)_420px] gap-6 px-9 py-8 max-[1599px]:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        <header className="flex items-start justify-between">
          <div>
            <h1 className="text-display">
              {greeting(now.getHours())}, {first}.
            </h1>
            <div className="mt-3 flex gap-2">
              <span className="rounded-full bg-blue-tint px-3.5 py-1.5 text-label text-blue">
                {format(now, "EEEE, MMM d")}
              </span>
              <span className="rounded-full bg-[#fbe4f7] px-3.5 py-1.5 text-label text-[#b0189b]">
                {focusMin > 0
                  ? `${h > 0 ? `${h}h ` : ""}${m > 0 ? `${m}m ` : ""}of deep work planned`
                      .replace("  ", " ")
                      .trim()
                  : "No focus blocks planned yet"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 lg:hidden xl:flex">
            <SearchPill />
            <NotificationsBell />
            <NewTaskButton />
          </div>
        </header>

        <div className="mt-6">
          <TodoCard />
        </div>

        <div className="mt-8">
          <CalendarPanel height={440}>
            <CoachBanner />
          </CalendarPanel>
        </div>
      </div>
      <aside className="flex min-w-0 flex-col gap-5 pt-[132px] max-[1599px]:pt-[132px]">
        <TodaysPlan />
        <DecisionPanel />
      </aside>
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
    <div className="mb-3 flex items-center gap-3 rounded-xl border border-line bg-canvas/60 px-4 py-2.5 text-label">
      <Icon name="sparkles" size={16} className="text-blue" />
      <span className="font-medium">Coach drafted your week</span>
      <span className="text-fg-secondary">
        {stats.protectedH}h protected for Evo v1 · {stats.added} added · {stats.moved} moved · plan
        strength {stats.strength}
      </span>
      <span className="ml-auto flex items-center gap-2">
        <Link href="/planner" className="rounded-full px-3 py-1.5 hover:bg-subtle">
          Review
        </Link>
        <Button
          variant="inverse"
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
