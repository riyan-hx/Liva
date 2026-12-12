"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { dt } from "@/lib/dates";
import { useStore } from "@/lib/store";
import { useUI } from "@/lib/ui";

const GO: Record<string, string> = {
  t: "/today",
  p: "/planner",
  g: "/goals",
  n: "/notes",
  c: "/content",
  o: "/coach",
};

/** Global keyboard shortcuts (DEV-HANDOFF §8). Ignored while typing in a field. */
export function Shortcuts() {
  const router = useRouter();
  const gPending = useRef(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing =
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.tagName === "SELECT" ||
        el.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const ui = useUI.getState();
        ui.setPalette(!ui.paletteOpen);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector("[role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (gPending.current) {
        gPending.current = false;
        if (GO[k]) {
          e.preventDefault();
          router.push(GO[k]);
        }
        return;
      }
      if (k === "g") {
        gPending.current = true;
        clearTimeout(timer);
        timer = setTimeout(() => (gPending.current = false), 1200);
      } else if (k === "n") {
        e.preventDefault();
        useUI.getState().setQuickAdd(true);
      } else if (k === "v") {
        e.preventDefault();
        router.push("/notes?record=1");
      } else if (k === "f") {
        const s = useStore.getState();
        const now = new Date();
        const ev = s.events
          .filter(
            (x) => !x.allDay && dt(x.end) > now && (x.kind === "focus" || x.kind === "task_block"),
          )
          .sort((a, b) => +dt(a.start) - +dt(b.start))[0];
        if (ev) {
          e.preventDefault();
          s.startFocus({
            eventId: ev.id,
            taskId: ev.taskId,
            title: ev.title,
            plannedMin: Math.round((+dt(ev.end) - +dt(ev.start)) / 60000),
          });
          router.push(`/focus/${ev.id}`);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, [router]);
  return null;
}
