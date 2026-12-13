"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { EVENT_COLORS } from "@/lib/colors";
import { useStore } from "@/lib/store";
import type { EventColor } from "@/lib/types";

const COLORS: EventColor[] = ["blue", "violet", "green", "orange", "red"];

/** Figma 04b — add a season goal (title, metric, cadence, milestones). */
export function AddGoalDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const addGoal = useStore((s) => s.addGoal);
  const workspaces = useStore((s) => s.workspaces);
  const toast = useStore((s) => s.toast);
  const [title, setTitle] = useState("");
  const [metric, setMetric] = useState("milestones done");
  const [target, setTarget] = useState(8);
  const [sessions, setSessions] = useState(3);
  const [hours, setHours] = useState(6);
  const [color, setColor] = useState<EventColor>("blue");
  const [ms, setMs] = useState("");
  const [ws, setWs] = useState(workspaces[0]?.id ?? "");

  const submit = () => {
    if (!title.trim()) return;
    addGoal({
      workspaceId: ws,
      title: title.trim(),
      color,
      metric: { label: metric, current: 0, target: Math.max(1, target) },
      cadence: { sessionsPerWeek: sessions, hoursPerWeek: hours },
      milestones: ms
        .split("\n")
        .map((m) => m.trim())
        .filter(Boolean),
    });
    toast("Goal added");
    setTitle("");
    setMs("");
    onOpenChange(false);
  };
  const field =
    "mt-1.5 h-10 w-full rounded-xl border border-line px-3 text-label outline-none focus:border-blue";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[min(520px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-surface p-5 shadow-popover outline-none sm:p-8"
        >
          <Dialog.Title className="text-[22px] font-bold">Add a goal</Dialog.Title>
          <label className="mt-5 block text-label font-medium">
            Goal
            <input
              autoFocus
              className={field}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Launch Lumid Evo v1"
            />
          </label>
          <div className="mt-4 grid grid-cols-[1fr_100px] gap-3">
            <label className="block text-label font-medium">
              Measured by
              <input className={field} value={metric} onChange={(e) => setMetric(e.target.value)} />
            </label>
            <label className="block text-label font-medium">
              Target
              <input
                type="number"
                min={1}
                className={field}
                value={target}
                onChange={(e) => setTarget(+e.target.value)}
              />
            </label>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="block text-label font-medium">
              Sessions / week
              <input
                type="number"
                min={1}
                max={14}
                className={field}
                value={sessions}
                onChange={(e) => setSessions(+e.target.value)}
              />
            </label>
            <label className="block text-label font-medium">
              Hours / week
              <input
                type="number"
                min={1}
                max={60}
                className={field}
                value={hours}
                onChange={(e) => setHours(+e.target.value)}
              />
            </label>
          </div>
          <label className="mt-4 block text-label font-medium">
            Workspace
            <select className={field} value={ws} onChange={(e) => setWs(e.target.value)}>
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-4 text-label font-medium">
            Colour
            <div className="mt-1.5 flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={EVENT_COLORS[c].label}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  style={{ background: EVENT_COLORS[c].solid }}
                  className={cn(
                    "size-7 rounded-full",
                    color === c && "ring-2 ring-fg ring-offset-2",
                  )}
                />
              ))}
            </div>
          </div>
          <label className="mt-4 block text-label font-medium">
            Milestones <span className="font-normal text-fg-tertiary">(one per line)</span>
            <textarea
              className={cn(field, "h-24 py-2")}
              value={ms}
              onChange={(e) => setMs(e.target.value)}
            />
          </label>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" pill onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant="inverse"
              pill
              className="px-5"
              disabled={!title.trim()}
              onClick={submit}
            >
              Add goal
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
