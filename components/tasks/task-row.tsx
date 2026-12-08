"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { Icon } from "@/components/icons";
import { DueChip, PriorityChip, StatusChip } from "@/components/ui/chips";
import { TaskCheckbox } from "@/components/ui/controls";
import { MiniMonth } from "@/components/ui/date-picker";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TASK_DRAG_TYPE } from "@/components/calendar/week-grid";
import { cn } from "@/lib/cn";
import { dt } from "@/lib/dates";
import { useStore } from "@/lib/store";
import type { Task } from "@/lib/types";
import { AddToCalendar } from "./add-to-calendar";

export interface Columns {
  date: boolean;
  priority: boolean;
  status: boolean;
}

/** Layout from DEV-HANDOFF §4: [handle][check][title+meta][Due 150][Priority 118][Status 128][actions 68]. */
export function rowGrid(c: Columns) {
  return `[handle]8px [check]18px [title]minmax(0,1fr) ${c.date ? "150px" : ""} ${c.priority ? "118px" : ""} ${c.status ? "128px" : ""} 68px`;
}

export function DuePicker({ task, now }: { task: Task; now: Date }) {
  const updateTask = useStore((s) => s.updateTask);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Change due date"
          className="rounded-full outline-offset-2"
        >
          <DueChip due={task.dueAt ? dt(task.dueAt) : null} hasTime={task.dueHasTime} now={now} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="p-3">
        <MiniMonth
          value={task.dueAt ? dt(task.dueAt) : null}
          weekStartsOn={weekStartsOn}
          onSelect={(d) =>
            updateTask(task.id, { dueAt: d.toISOString(), dueHasTime: false, needsDecision: false })
          }
        />
        {task.dueAt && (
          <PopoverClose
            onClick={() => updateTask(task.id, { dueAt: undefined, dueHasTime: false })}
            className="mt-2 w-full rounded-md py-1.5 text-label text-fg-secondary hover:bg-subtle"
          >
            Clear date
          </PopoverClose>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function TaskRow({
  task,
  now,
  columns,
  selected,
  completedStyle,
}: {
  task: Task;
  now: Date;
  columns: Columns;
  selected?: boolean;
  completedStyle?: boolean;
}) {
  const toggleDone = useStore((s) => s.toggleDone);
  const setStatus = useStore((s) => s.setStatus);
  const updateTask = useStore((s) => s.updateTask);
  const deleteTask = useStore((s) => s.deleteTask);
  const workspaces = useStore((s) => s.workspaces);
  const goals = useStore((s) => s.goals);
  const done = task.status === "done";
  const ws = workspaces.find((w) => w.id === task.workspaceId);
  const goal = goals.find((g) => g.id === task.goalId);
  const meta = [
    task.projectLabel ?? ws?.name,
    task.estimateMin
      ? task.estimateMin >= 60 && task.estimateMin % 60 === 0
        ? `${task.estimateMin / 60}h`
        : `${task.estimateMin}m`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(TASK_DRAG_TYPE, task.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      data-testid="task-row"
      data-task-id={task.id}
      style={{ gridTemplateColumns: rowGrid(columns) }}
      className={cn(
        "group grid min-h-[52px] items-center gap-3 rounded-[10px] px-2 py-[7px] transition-colors duration-100",
        selected ? "bg-blue-tint ring-1 ring-blue" : "hover:bg-canvas",
      )}
    >
      <span
        aria-hidden
        className="cursor-grab text-line-checkbox opacity-0 group-hover:opacity-100"
      >
        <Icon name="more" size={12} className="rotate-90" />
      </span>
      <TaskCheckbox
        checked={done}
        label={`Complete ${task.title}`}
        onChange={() => toggleDone(task.id)}
        color={goal?.color}
      />
      <div className="min-w-0">
        <div
          className={cn(
            "truncate text-body-medium",
            (done || completedStyle) && "text-fg-tertiary line-through",
          )}
        >
          {task.title}
        </div>
        <div className="truncate text-caption text-fg-tertiary">
          {meta}
          {task.rolledCount > 0 && (
            <span className={task.rolledCount >= 3 ? "text-red" : ""}>
              {" "}
              · Rolled {task.rolledCount}×
            </span>
          )}
        </div>
      </div>
      {columns.date && (
        <div>
          <DuePicker task={task} now={now} />
        </div>
      )}
      {columns.priority && (
        <div>
          <Dropdown.Root>
            <Dropdown.Trigger
              aria-label={`Priority: ${task.priority}`}
              className="rounded-full outline-offset-2"
            >
              <PriorityChip level={task.priority} />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content
                align="start"
                sideOffset={4}
                className="z-50 min-w-32 rounded-lg border border-line bg-surface p-1 shadow-popover"
              >
                {(["high", "medium", "low", "none"] as const).map((p) => (
                  <Dropdown.Item
                    key={p}
                    onSelect={() => updateTask(task.id, { priority: p })}
                    className="cursor-pointer rounded-md px-2 py-1.5 text-label outline-none data-[highlighted]:bg-subtle"
                  >
                    <PriorityChip level={p} />
                  </Dropdown.Item>
                ))}
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
        </div>
      )}
      {columns.status && (
        <div>
          <StatusChip status={task.status} onChange={(s) => setStatus(task.id, s)} />
        </div>
      )}
      <div className="flex items-center justify-end gap-1 opacity-60 transition-opacity group-hover:opacity-100">
        <AddToCalendar task={task}>
          <button
            type="button"
            aria-label={`Add “${task.title}” to calendar`}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-md hover:bg-muted",
              task.timeBlockId ? "bg-blue-tint text-blue" : "text-fg-secondary",
            )}
          >
            <Icon name="calendar" size={16} />
          </button>
        </AddToCalendar>
        <Dropdown.Root>
          <Dropdown.Trigger
            aria-label="More actions"
            className="inline-flex size-8 items-center justify-center rounded-md text-fg-secondary outline-offset-2 hover:bg-muted"
          >
            <Icon name="more" size={16} />
          </Dropdown.Trigger>
          <Dropdown.Portal>
            <Dropdown.Content
              align="end"
              sideOffset={4}
              className="z-50 min-w-44 rounded-lg border border-line bg-surface p-1 shadow-popover"
            >
              <MenuItem onSelect={() => setStatus(task.id, "blocked")}>Mark as blocked</MenuItem>
              <MenuItem
                onSelect={() => updateTask(task.id, { bucket: "someday", dueAt: undefined })}
              >
                Move to Someday
              </MenuItem>
              <MenuItem danger onSelect={() => deleteTask(task.id)}>
                Delete task
              </MenuItem>
            </Dropdown.Content>
          </Dropdown.Portal>
        </Dropdown.Root>
      </div>
    </div>
  );
}

function MenuItem({
  children,
  onSelect,
  danger,
}: {
  children: React.ReactNode;
  onSelect: () => void;
  danger?: boolean;
}) {
  return (
    <Dropdown.Item
      onSelect={onSelect}
      className={cn(
        "cursor-pointer rounded-md px-2.5 py-1.5 text-label outline-none data-[highlighted]:bg-subtle",
        danger && "text-red",
      )}
    >
      {children}
    </Dropdown.Item>
  );
}
