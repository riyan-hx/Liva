"use client";

import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import type { CoachMessage } from "@/lib/types";

const DOT: Record<string, string> = {
  event: "bg-blue",
  task: "bg-green",
  goal: "bg-violet",
  memory: "bg-orange",
};

/** Review card for the AI coach's changes: Apply all / Dismiss, then Undo for 24 h. */
export function PlanCard({ m }: { m: CoachMessage }) {
  const apply = useStore((s) => s.applyPlan);
  const undo = useStore((s) => s.undoPlan);
  const dismiss = useStore((s) => s.dismissPlan);
  const toast = useStore((s) => s.toast);
  const p = m.plan!;
  return (
    <div className="mt-3 rounded-2xl border border-line bg-surface p-4 text-fg">
      <div className="text-label font-medium">
        {p.title ?? `${p.actions.length} change${p.actions.length > 1 ? "s" : ""}`}
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {p.labels.map((l, i) => (
          <li key={i} className="flex items-start gap-2.5 text-label">
            <span
              className={`mt-[7px] size-1.5 shrink-0 rounded-full ${DOT[p.actions[i].type.split(".")[0]] ?? "bg-gray"}`}
            />
            <span className={p.actions[i].type.endsWith("delete") ? "text-red" : ""}>{l}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center gap-2">
        {p.status === "pending" && (
          <>
            <Button
              variant="inverse"
              size="sm"
              pill
              onClick={() =>
                toast(apply(m.id) ? "Done — you can undo for 24 hours" : "Nothing changed")
              }
            >
              Apply
            </Button>
            <Button variant="ghost" size="sm" pill onClick={() => dismiss(m.id)}>
              Dismiss
            </Button>
          </>
        )}
        {p.status === "applied" && (
          <>
            <span className="text-caption text-[#1e8e3e]">Applied ✓</span>
            <Button variant="ghost" size="sm" pill onClick={() => undo(m.id)}>
              Undo
            </Button>
          </>
        )}
        {p.status === "dismissed" && (
          <span className="text-caption text-fg-tertiary">Dismissed</span>
        )}
        {p.status === "undone" && <span className="text-caption text-fg-tertiary">Undone</span>}
      </div>
    </div>
  );
}
