"use client";

import { differenceInCalendarDays } from "date-fns";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AddGoalDialog } from "@/components/goals/add-goal-dialog";
import { Trajectory } from "@/components/goals/trajectory";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { EVENT_COLORS } from "@/lib/colors";
import { dt, format } from "@/lib/dates";
import { detectDrift, goalStatus, plansKept } from "@/lib/goals";
import { useNow } from "@/lib/hooks";
import { useStore } from "@/lib/store";

const STATUS = {
  on_track: { label: "On track", pill: "bg-green-tint text-green", dot: "bg-green" },
  adjust: { label: "Needs attention", pill: "bg-orange-tint text-orange", dot: "bg-orange" },
  off_track: { label: "Off track", pill: "bg-red-tint text-red", dot: "bg-red" },
} as const;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const card = "rounded-[20px] border border-line bg-surface shadow-card";
const btn =
  "flex items-center justify-center rounded-full px-5 py-[11px] text-[14px] leading-[1.4] font-medium";

export default function GoalsPage() {
  const now = useNow(60000);
  const router = useRouter();
  const season = useStore((s) => s.season);
  const goals = useStore((s) => s.goals);
  const milestones = useStore((s) => s.milestones);
  const events = useStore((s) => s.events);
  const toggleMilestone = useStore((s) => s.toggleMilestone);
  const addMilestone = useStore((s) => s.addMilestone);
  const applyDriftFix = useStore((s) => s.applyDriftFix);
  const toast = useStore((s) => s.toast);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const dayIn = Math.max(1, differenceInCalendarDays(now, dt(season.startDate)) + 1);
  const daysLeft = Math.max(0, differenceInCalendarDays(dt(season.endDate), now));
  const kept = useMemo(() => plansKept(events, season, now), [events, season, now]);
  const deepH = useMemo(
    () =>
      Math.round(
        events
          .filter((e) => e.kind === "focus" && dt(e.end) <= now && !e.missed)
          .reduce((m, e) => m + (+dt(e.end) - +dt(e.start)) / 3600000, 0),
      ),
    [events, now],
  );
  const drift = useMemo(() => detectDrift(events, now)[0], [events, now]);
  const driftGoal = goals.find((g) => g.id === drift?.goalId);

  return (
    <div className="flex flex-col gap-5 px-4 py-5 sm:gap-7 sm:px-6 lg:px-12 lg:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-[12px] leading-[1.4] font-medium tracking-[0.06px] text-fg-tertiary uppercase">
            {season.name} · {format(dt(season.startDate), "MMM d")} –{" "}
            {format(dt(season.endDate), "MMM d")}
          </p>
          <h1 className="text-[26px] leading-[1.12] font-bold tracking-[-0.65px] sm:text-[34px] sm:tracking-[-0.85px]">
            Your season, at a glance.
          </h1>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            className={cn(btn, "border border-line bg-surface")}
            onClick={() => router.push("/coach")}
          >
            Season review
          </button>
          <button
            type="button"
            className={cn(btn, "bg-inverse text-white")}
            onClick={() => setAdding(true)}
          >
            Add goal
          </button>
        </div>
      </header>

      <section
        aria-label="Season timeline"
        className={cn(card, "flex flex-col gap-[18px] p-4 sm:p-6")}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <dl className="grid grid-cols-2 gap-x-7 gap-y-3 sm:flex sm:gap-7">
            {[
              [dayIn, "Days in"],
              [daysLeft, "Days left"],
              [`${kept}%`, "Plans kept"],
              [`${deepH}h`, "Deep work"],
            ].map(([v, k]) => (
              <div key={k} className="flex flex-col-reverse gap-0.5">
                <dt className="text-[12px] leading-[1.4] tracking-[0.06px] text-fg-secondary">
                  {k}
                </dt>
                <dd className="text-[28px] leading-none font-medium tracking-[-1.1px] sm:text-[36px] sm:tracking-[-1.44px]">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-3.5">
            {(["on_track", "adjust", "off_track"] as const).map((k) => (
              <span
                key={k}
                className="flex items-center gap-1.5 text-[12px] tracking-[0.06px] text-fg-secondary"
              >
                <span className={cn("size-2 rounded-full", STATUS[k].dot)} />
                {k === "adjust" ? "Adjust" : STATUS[k].label}
              </span>
            ))}
          </div>
        </div>
        {goals.length ? (
          <Trajectory goals={goals} season={season} now={now} />
        ) : (
          <p className="py-16 text-center text-[14px] text-fg-secondary">
            Add a goal to see your trajectory.
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {goals.map((g) => {
          const ms = milestones.filter((m) => m.goalId === g.id).sort((a, b) => a.order - b.order);
          const st = STATUS[goalStatus(g, season, now)];
          const c = EVENT_COLORS[g.color];
          const pct = Math.round(Math.min(1, g.metric.current / g.metric.target) * 100);
          return (
            <article key={g.id} className={cn(card, "flex flex-col gap-4 px-6 py-[22px]")}>
              <div className="flex items-center justify-between">
                <span
                  className="flex size-9 items-center justify-center rounded-[10px]"
                  style={{ background: c.tint, color: c.solid }}
                >
                  <Icon name="target" size={18} />
                </span>
                <span
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] leading-[1.4] font-medium tracking-[0.06px]",
                    st.pill,
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", st.dot)} />
                  {st.label}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h2 className="text-[20px] leading-[1.3] font-medium tracking-[-0.3px]">
                  {g.title}
                </h2>
                <p className="text-[14px] leading-[1.55] text-fg-secondary">
                  {g.metric.current} of {g.metric.target} {g.metric.label}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded bg-muted">
                  <div
                    className="h-full rounded"
                    style={{ width: `${pct}%`, background: c.solid }}
                  />
                </div>
                <span className="text-[20px] font-medium tracking-[-0.8px]">{pct}%</span>
              </div>
              <hr className="border-line" />
              <div className="flex flex-col gap-2.5">
                <p className="text-[12px] leading-[1.4] font-medium tracking-[0.06px] text-fg-tertiary">
                  MILESTONES
                </p>
                {ms.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="checkbox"
                    aria-checked={m.done}
                    onClick={() => toggleMilestone(m.id)}
                    className="flex items-center gap-2.5 text-left"
                  >
                    {m.done ? (
                      <Icon name="check-circle" size={18} style={{ color: c.solid }} />
                    ) : (
                      <span className="m-px size-4 rounded-full border-[1.5px] border-line-checkbox" />
                    )}
                    <span
                      className={cn(
                        "text-[13px] leading-[1.4] font-medium tracking-[0.065px]",
                        m.done ? "text-fg-tertiary line-through" : "text-fg",
                      )}
                    >
                      {m.title}
                    </span>
                  </button>
                ))}
                {open === g.id ? (
                  <input
                    autoFocus
                    aria-label={`Add milestone to ${g.title}`}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={() => setOpen(null)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && draft.trim()) {
                        addMilestone(g.id, draft.trim());
                        setDraft("");
                      }
                      if (e.key === "Escape") setOpen(null);
                    }}
                    placeholder="New milestone…"
                    className="h-8 rounded-lg bg-canvas px-2.5 text-[13px] outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setOpen(g.id)}
                    className="flex items-center gap-2.5 text-left text-[13px] font-medium text-fg-tertiary hover:text-fg"
                  >
                    <Icon name="plus" size={18} /> Add milestone
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => router.push("/planner")}
                className="mt-auto flex items-center justify-between rounded-xl bg-canvas px-3 py-2.5"
              >
                <span className="flex items-center gap-1.5 text-[12px] leading-[1.4] tracking-[0.06px] text-fg-secondary">
                  <Icon name="clock" size={14} />
                  {g.cadence.sessionsPerWeek} sessions / week · {g.cadence.hoursPerWeek}h
                </span>
                <Icon name="chevron-right" size={14} className="text-fg-tertiary" />
              </button>
            </article>
          );
        })}
      </div>

      {drift && driftGoal && (
        <section
          aria-label="Coach insight"
          className="flex flex-wrap items-center gap-4 rounded-[20px] bg-inverse px-5 py-5 sm:flex-nowrap sm:px-6 sm:py-[22px]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#3a3a3c] text-white">
            <Icon name="sparkles" size={20} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.4]">
            <p className="text-[14px] font-medium text-white">
              {driftGoal.title} is drifting: {DAYS[drift.weekday]} {drift.band}s keep slipping.
            </p>
            <p className="text-[12px] tracking-[0.06px] text-fg-tertiary">
              Moving {drift.count} blocks to mornings puts you back on track. Your best focus hours
              are 9–11 AM.
            </p>
          </div>
          <button
            type="button"
            className="rounded-full bg-surface px-3.5 py-[7px] text-[13px] leading-[1.4] font-medium"
            onClick={() => {
              const n = applyDriftFix(driftGoal.id);
              toast(`Moved ${n} block${n === 1 ? "" : "s"} to mornings`);
            }}
          >
            Apply fix
          </button>
          <button
            type="button"
            className="rounded-full px-3.5 py-[7px] text-[13px] leading-[1.4] font-medium text-white"
            onClick={() => router.push("/coach")}
          >
            Chat with coach
          </button>
        </section>
      )}
      <AddGoalDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}
