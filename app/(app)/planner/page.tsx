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
    <div className="flex flex-col gap-6 px-4 py-5 sm:px-6 lg:px-9 lg:py-8 xl:flex-row">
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
