"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Card, Steps } from "@/components/shell/onboarding-card";
import { RequireAuth } from "@/components/shell/require-auth";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

const SUGGESTED = [
  "Validate with 15 psychologists",
  "Finish final-year project",
  "Run a half marathon",
];

function GoalPageInner() {
  const router = useRouter();
  const complete = useStore((s) => s.completeOnboarding);
  const connected = useStore((s) => s.calendarConnected);
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const draft = () => {
    if (!goal.trim() || busy) return;
    setBusy(true);
    complete({ calendar: connected, goalTitle: goal.trim(), metric: 8 });
    router.push("/planner?welcome=1");
  };
  return (
    <div className="w-full max-w-[560px]">
      <Steps active={2} />
      <Card>
        <div className="flex items-center gap-2.5 text-label font-medium text-purple">
          <span className="flex size-8 items-center justify-center rounded-lg bg-purple-tint">
            <Icon name="sparkles" size={16} />
          </span>{" "}
          Coach
        </div>
        <h1 className="mt-6 text-[24px] leading-[1.3] font-bold tracking-[-0.3px]">
          What&apos;s the one goal that would make this season feel like a win?
        </h1>
        <p className="mt-5 text-label text-fg-secondary">
          Seasons are 12 weeks. Pick up to 3 goals — you can add the rest later.
        </p>
        <input
          autoFocus
          aria-label="Season goal"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && draft()}
          placeholder="Launch Lumid Evo v1 by March"
          className="mt-6 h-[50px] w-full rounded-2xl border-2 border-blue px-4 text-[15px] outline-none placeholder:text-fg-tertiary"
        />
        <p className="mt-6 text-eyebrow text-fg-tertiary">SUGGESTED FROM YOUR CALENDAR</p>
        <div className="mt-3 flex flex-col gap-2">
          {SUGGESTED.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setGoal(s)}
              className="flex h-10 items-center gap-2.5 rounded-xl bg-canvas px-4 text-left text-label hover:bg-subtle"
            >
              <Icon name="target" size={16} /> {s}
            </button>
          ))}
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <Button variant="ghost" pill onClick={() => router.push("/onboarding/connect")}>
            Back
          </Button>
          <Button
            variant="inverse"
            pill
            className="h-[42px] px-5"
            disabled={!goal.trim() || busy}
            onClick={draft}
          >
            Draft my week
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default function GoalPage() {
  return (
    <RequireAuth>
      <GoalPageInner />
    </RequireAuth>
  );
}
