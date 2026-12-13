"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { QuickAdd } from "@/components/tasks/quick-add";
import { useUI } from "@/lib/ui";

/** Global quick-add (N, New task, ⌘K → New task). */
export function QuickAddDialog() {
  const open = useUI((s) => s.quickAddOpen);
  const set = useUI((s) => s.setQuickAdd);
  return (
    <Dialog.Root open={open} onOpenChange={set}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[max(env(safe-area-inset-top),12px)] left-1/2 z-50 w-[min(860px,calc(100vw-16px))] -translate-x-1/2 outline-none sm:top-[18vh]"
        >
          <Dialog.Title className="sr-only">New task</Dialog.Title>
          <QuickAdd onClose={() => set(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
