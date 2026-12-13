"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/icons";

const POINTS = [
  "Protected focus blocks around your goal",
  "Your meetings kept exactly where they are",
  "A shutdown time so work stops when you say",
  "Tasks scheduled into free gaps, never over meetings",
];

/** Figma 00d — shown once after onboarding at /planner?welcome=1. */
export function WelcomeDialog({ open }: { open: boolean }) {
  const router = useRouter();
  const close = () => router.replace("/planner");
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-3xl bg-surface p-6 shadow-popover outline-none sm:p-8"
        >
          <Dialog.Title className="text-[22px] font-bold">
            Here&apos;s your week, already planned
          </Dialog.Title>
          <ul className="mt-5 flex flex-col gap-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-label">
                <Icon name="check" size={16} className="mt-0.5 text-green" /> {p}
              </li>
            ))}
          </ul>
          <div className="mt-7 flex items-center justify-between">
            <Button variant="ghost" pill onClick={close}>
              Review changes
            </Button>
            <Button
              variant="inverse"
              pill
              className="h-[42px] px-5"
              onClick={() => router.replace("/today")}
            >
              Looks good — go to Today
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
