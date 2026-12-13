"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/cn";
import type { EventColor } from "@/lib/types";
import { EVENT_COLORS } from "@/lib/colors";

export function TaskCheckbox({
  checked,
  onChange,
  color,
  label,
  className,
}: {
  checked: boolean;
  onChange?: (v: boolean) => void;
  color?: EventColor;
  label: string;
  className?: string;
}) {
  const c = color ? EVENT_COLORS[color].solid : undefined;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange?.(!checked);
      }}
      style={
        c
          ? { borderColor: checked ? c : undefined, background: checked ? c : undefined }
          : undefined
      }
      className={cn(
        "inline-flex size-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors duration-100",
        checked
          ? "border-fg bg-fg text-white"
          : "border-line-checkbox bg-surface hover:border-fg-tertiary",
        className,
      )}
    >
      {checked && <Icon name="check" size={11} strokeWidth={2.5} style={{ strokeWidth: 2.5 }} />}
    </button>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={label}
      className="relative h-[22px] w-9 shrink-0 rounded-full bg-line-strong transition-colors duration-150 data-[state=checked]:bg-green"
    >
      <SwitchPrimitive.Thumb className="block size-[18px] translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-150 data-[state=checked]:translate-x-[16px]" />
    </SwitchPrimitive.Root>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
  large,
}: {
  large?: boolean;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("inline-flex gap-0.5 rounded-[9px] bg-muted p-0.5", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-[7px] py-[5px] leading-[1.4] font-medium whitespace-nowrap transition-colors",
            large ? "px-3 text-[13px] sm:px-4" : "px-3 text-[12px]",
            o.value === value
              ? "bg-surface text-fg shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
              : "text-fg-secondary hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Avatar({
  initials,
  color = "blue",
  size = 28,
  className,
}: {
  initials: string;
  color?: EventColor;
  size?: number;
  className?: string;
}) {
  return (
    <span
      style={{
        width: size,
        height: size,
        background: EVENT_COLORS[color].solid,
        fontSize: Math.max(9, size * 0.36),
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        className,
      )}
    >
      {initials}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-subtle", className)} />;
}
