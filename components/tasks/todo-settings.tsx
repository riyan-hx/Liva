"use client";

import { Icon } from "@/components/icons";
import { Switch } from "@/components/ui/controls";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DEFAULT_SETTINGS } from "@/lib/seed";
import { useStore } from "@/lib/store";
import type { UserSettings } from "@/lib/types";

const GROUPS = [
  ["due", "Due date"],
  ["workspace", "Workspace"],
  ["priority", "Priority"],
] as const;
const SORTS = [
  ["due", "Due date"],
  ["priority", "Priority, then due"],
  ["manual", "Manual"],
] as const;
const FILTERS = [
  ["today", "Today"],
  ["week", "This week"],
  ["all", "All"],
] as const;

function Select<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-8 cursor-pointer appearance-none rounded-md bg-transparent pr-5 text-right text-label text-fg-secondary outline-offset-2 hover:text-fg"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <Icon
        name="chevron-down"
        size={12}
        className="pointer-events-none absolute right-0 text-fg-secondary"
      />
    </label>
  );
}

/** To-Do settings popover (Figma 1:973 §2). Changes apply immediately. */
export function TodoSettings({ children }: { children: React.ReactNode }) {
  const todo = useStore((s) => s.settings.todo);
  const shutdown = useStore((s) => s.settings.shutdownTime);
  const update = useStore((s) => s.updateTodoSettings);
  const shut = new Date(`2000-01-01T${shutdown}`).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: shutdown.endsWith("00") ? undefined : "2-digit",
  });
  const row = (
    label: string,
    sub: string | undefined,
    key: keyof UserSettings["todo"]["show"] | "carryOverUnfinished" | "autoBlockToday",
  ) => {
    const checked =
      key in todo.show
        ? todo.show[key as keyof typeof todo.show]
        : (todo[key as "carryOverUnfinished"] as boolean);
    return (
      <div className="flex items-center justify-between py-2">
        <div>
          <div className="text-label">{label}</div>
          {sub && <div className="text-caption text-fg-tertiary">{sub}</div>}
        </div>
        <Switch
          label={label}
          checked={checked}
          onCheckedChange={(v) =>
            key in todo.show ? update({ show: { ...todo.show, [key]: v } }) : update({ [key]: v })
          }
        />
      </div>
    );
  };
  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-[340px] p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-section">To-Do settings</h3>
          <PopoverClose aria-label="Close" className="text-fg-secondary hover:text-fg">
            <Icon name="x" size={16} />
          </PopoverClose>
        </div>
        <p className="text-eyebrow text-fg-tertiary">View</p>
        <div className="flex items-center justify-between py-1">
          <span className="text-label">Group by</span>
          <Select
            label="Group by"
            value={todo.groupBy}
            options={GROUPS}
            onChange={(v) => update({ groupBy: v })}
          />
        </div>
        <div className="flex items-center justify-between py-1">
          <span className="text-label">Sort by</span>
          <Select
            label="Sort by"
            value={todo.sortBy}
            options={SORTS}
            onChange={(v) => update({ sortBy: v })}
          />
        </div>
        <div className="flex items-center justify-between py-1">
          <span className="text-label">Default filter</span>
          <Select
            label="Default filter"
            value={todo.defaultFilter}
            options={FILTERS}
            onChange={(v) => update({ defaultFilter: v })}
          />
        </div>
        <p className="mt-3 text-eyebrow text-fg-tertiary">Show</p>
        {row("Date labels", undefined, "date")}
        {row("Priority", undefined, "priority")}
        {row("Status", undefined, "status")}
        {row("Completed tasks", undefined, "completed")}
        <p className="mt-3 text-eyebrow text-fg-tertiary">Behaviour</p>
        {row(
          "Carry over unfinished",
          `Moves to tomorrow at ${shut} shutdown`,
          "carryOverUnfinished",
        )}
        {row("Auto-block today's tasks", "Finds free slots on your calendar", "autoBlockToday")}
        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => update(DEFAULT_SETTINGS.todo)}
            className="text-label text-fg-secondary hover:text-fg"
          >
            Reset to default
          </button>
          <PopoverClose className="h-9 rounded-full bg-blue px-5 text-label font-medium text-white">
            Done
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  );
}
