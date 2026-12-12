"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoogleCalendarConnect } from "@/components/calendar/google-connect";
import { Card, Steps } from "@/components/shell/onboarding-card";
import { RequireAuth } from "@/components/shell/require-auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useGoogle } from "@/lib/google/auth";
import { useStore } from "@/lib/store";

function ConnectPageInner() {
  const router = useRouter();
  const workspaces = useStore((s) => s.workspaces);
  const addWorkspace = useStore((s) => s.addWorkspace);
  const setConnected = useStore((s) => s.setCalendarConnected);
  const google = useGoogle((g) => g.status);
  const [on, setOn] = useState<string[]>(["ws-ai", "ws-studio", "ws-college"]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const next = () => {
    setConnected(google === "connected");
    router.push("/onboarding/goal");
  };
  return (
    <div className="w-full max-w-[560px]">
      <Steps active={1} />
      <Card>
        <p className="text-label-sm font-medium text-blue">Step 1 of 3</p>
        <h1 className="mt-5 text-[24px] font-bold tracking-[-0.3px]">Bring your week in</h1>
        <p className="mt-4 text-label text-fg-secondary">
          Liva reads your calendar to find free time and protect focus blocks. You can skip and
          connect later.
        </p>
        <div className="mt-5">
          <GoogleCalendarConnect returnTo="/onboarding/connect" />
        </div>
        <p className="mt-6 text-eyebrow text-fg-tertiary">YOUR WORKSPACES</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {workspaces.map((w) => {
            const sel = on.includes(w.id);
            return (
              <button
                key={w.id}
                type="button"
                aria-pressed={sel}
                onClick={() => setOn(sel ? on.filter((x) => x !== w.id) : [...on, w.id])}
                className={cn(
                  "h-9 rounded-full border px-3.5 text-label",
                  sel ? "border-blue bg-blue-tint text-blue" : "border-line",
                )}
              >
                {w.name}
              </button>
            );
          })}
          {adding ? (
            <input
              autoFocus
              aria-label="Workspace name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && name.trim()) {
                  addWorkspace(name.trim());
                  setName("");
                  setAdding(false);
                }
                if (e.key === "Escape") setAdding(false);
              }}
              className="h-9 w-36 rounded-full border border-blue px-3.5 text-label outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="h-9 rounded-full border border-line px-3.5 text-label"
            >
              + Add
            </button>
          )}
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <Button variant="ghost" pill onClick={next}>
            Skip for now
          </Button>
          <Button variant="inverse" pill className="h-[42px] px-5" onClick={next}>
            Continue
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default function ConnectPage() {
  return (
    <RequireAuth>
      <ConnectPageInner />
    </RequireAuth>
  );
}
