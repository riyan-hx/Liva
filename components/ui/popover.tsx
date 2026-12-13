"use client";

import * as P from "@radix-ui/react-popover";
import { cn } from "@/lib/cn";

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export const PopoverAnchor = P.Anchor;
export const PopoverClose = P.Close;

export function PopoverContent({
  className,
  align = "end",
  sideOffset = 8,
  ...rest
}: React.ComponentProps<typeof P.Content>) {
  return (
    <P.Portal>
      <P.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          "z-50 rounded-xl border border-line bg-surface p-3 text-fg shadow-popover outline-none",
          // never wider or taller than the screen (phones)
          "max-h-[var(--radix-popover-content-available-height)] max-w-[calc(100vw-24px)] overflow-y-auto",
          "data-[state=open]:animate-[pop_150ms_ease-out]",
          className,
        )}
        {...rest}
      />
    </P.Portal>
  );
}
