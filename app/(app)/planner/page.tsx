"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CalendarPanel } from "@/components/calendar/calendar-panel";
import { PlannerInspector } from "@/components/planner/inspector";
import { WelcomeDialog } from "@/components/planner/welcome-dialog";
import { CoachBanner } from "../today/page";

function Planner() {
  const welcome = useSearchParams().get("welcome") === "1";
  return (
    <div className="flex gap-6 px-9 py-8">
      <div className="min-w-0 flex-1">
        <CalendarPanel height={680}>
          <CoachBanner />
        </CalendarPanel>
      </div>
      <PlannerInspector onPickDay={() => {}} />
      <WelcomeDialog open={welcome} />
    </div>
  );
}

export default function PlannerPage() {
  return (
    <Suspense>
      <Planner />
    </Suspense>
  );
}
