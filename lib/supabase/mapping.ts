/** Store ⇄ Postgres mapping. camelCase TS fields ↔ snake_case columns; undefined ⇄ null. */
import type { LivaState } from "../store";

type Field = readonly [ts: string, col: string];

export interface TableSpec {
  table: string;
  /** key on the store state holding the array of rows */
  key:
    | "workspaces"
    | "goals"
    | "milestones"
    | "tasks"
    | "events"
    | "focus"
    | "notes"
    | "channels"
    | "posts"
    | "threads"
    | "messages"
    | "memories";
  fields: readonly Field[];
}

const same = (...names: string[]): Field[] => names.map((n) => [n, n] as const);

export const TABLES: readonly TableSpec[] = [
  { table: "workspaces", key: "workspaces", fields: same("id", "name", "color", "avatar") },
  {
    table: "goals",
    key: "goals",
    fields: [
      ["id", "id"],
      ["seasonId", "season_id"],
      ["workspaceId", "workspace_id"],
      ["title", "title"],
      ["color", "color"],
      ["metric", "metric"],
      ["cadence", "cadence"],
    ],
  },
  {
    table: "milestones",
    key: "milestones",
    fields: [
      ["id", "id"],
      ["goalId", "goal_id"],
      ["title", "title"],
      ["done", "done"],
      ["dueDate", "due_date"],
      ["order", "order"],
    ],
  },
  {
    table: "tasks",
    key: "tasks",
    fields: [
      ["id", "id"],
      ["workspaceId", "workspace_id"],
      ["goalId", "goal_id"],
      ["projectLabel", "project_label"],
      ["title", "title"],
      ["notes", "notes"],
      ["dueAt", "due_at"],
      ["dueHasTime", "due_has_time"],
      ["priority", "priority"],
      ["status", "status"],
      ["estimateMin", "estimate_min"],
      ["bucket", "bucket"],
      ["rolledCount", "rolled_count"],
      ["lastRolledAt", "last_rolled_at"],
      ["needsDecision", "needs_decision"],
      ["timeBlockId", "time_block_id"],
      ["sourceNoteId", "source_note_id"],
      ["completedAt", "completed_at"],
      ["sortOrder", "sort_order"],
      ["createdAt", "created_at"],
    ],
  },
  {
    table: "events",
    key: "events",
    fields: [
      ["id", "id"],
      ["title", "title"],
      ["start", "start_at"],
      ["end", "end_at"],
      ["allDay", "all_day"],
      ["kind", "kind"],
      ["color", "color"],
      ["goalId", "goal_id"],
      ["taskId", "task_id"],
      ["protected", "protected"],
      ["focusMode", "focus_mode"],
      ["missed", "missed"],
      ["alertMinBefore", "alert_min_before"],
      ["attendees", "attendees"],
      ["joinUrl", "join_url"],
      ["suggestedBy", "suggested_by"],
      ["note", "note"],
    ],
  },
  {
    table: "focus_sessions",
    key: "focus",
    fields: [
      ["id", "id"],
      ["eventId", "event_id"],
      ["taskId", "task_id"],
      ["title", "title"],
      ["startedAt", "started_at"],
      ["endedAt", "ended_at"],
      ["pausedMs", "paused_ms"],
      ["pausedAt", "paused_at"],
      ["plannedMin", "planned_min"],
    ],
  },
  {
    table: "notes",
    key: "notes",
    fields: [
      ["id", "id"],
      ["workspaceId", "workspace_id"],
      ["goalId", "goal_id"],
      ["type", "type"],
      ["title", "title"],
      ["titleByCoach", "title_by_coach"],
      ["body", "body"],
      ["durationSec", "duration_sec"],
      ["recordedOn", "recorded_on"],
      ["transcript", "transcript"],
      ["summary", "summary"],
      ["extractedTasks", "extracted_tasks"],
      ["tags", "tags"],
      ["status", "status"],
      ["createdAt", "created_at"],
    ],
  },
  {
    table: "channels",
    key: "channels",
    fields: [
      ["id", "id"],
      ["network", "network"],
      ["handle", "handle"],
      ["workspaceId", "workspace_id"],
      ["synced", "synced"],
    ],
  },
  {
    table: "posts",
    key: "posts",
    fields: [
      ["id", "id"],
      ["channelId", "channel_id"],
      ["title", "title"],
      ["body", "body"],
      ["state", "state"],
      ["scheduledAt", "scheduled_at"],
      ["sourceNoteId", "source_note_id"],
      ["format", "format"],
    ],
  },
  {
    table: "threads",
    key: "threads",
    fields: [
      ["id", "id"],
      ["title", "title"],
      ["workspaceId", "workspace_id"],
      ["updatedAt", "updated_at"],
    ],
  },
  {
    table: "messages",
    key: "messages",
    fields: [
      ["id", "id"],
      ["threadId", "thread_id"],
      ["role", "role"],
      ["text", "text"],
      ["toolCalls", "tool_calls"],
      ["proposal", "proposal"],
      ["plan", "plan"],
      ["createdAt", "created_at"],
    ],
  },
  {
    table: "memories",
    key: "memories",
    fields: [
      ["id", "id"],
      ["text", "text"],
      ["kind", "kind"],
      ["source", "source"],
      ["createdAt", "created_at"],
    ],
  },
];

type Rec = Record<string, unknown>;

export function toRow(spec: TableSpec, obj: Rec, userId: string): Rec {
  const row: Rec = { user_id: userId };
  for (const [ts, col] of spec.fields) {
    const v = obj[ts];
    if (v !== undefined && v !== null) row[col] = v;
    // omit undefined so column defaults apply, but clear nullable columns explicitly
    else if (ts !== "id") row[col] = null;
  }
  return row;
}

export function fromRow(spec: TableSpec, row: Rec): Rec {
  const obj: Rec = {};
  for (const [ts, col] of spec.fields) {
    const v = row[col];
    if (v !== null && v !== undefined) obj[ts] = v;
  }
  return obj;
}

/** The slice of store state that is persisted remotely, as plain rows. */
export function toUserStateRow(s: LivaState, userId: string): Rec {
  return {
    user_id: userId,
    onboarded: s.onboarded,
    settings: s.settings,
    calendar_connected: s.calendarConnected,
    workspace_filter: s.workspaceFilter,
    streak_days: s.streak.days,
    streak_last_day: s.streak.lastDay ?? null,
    last_rollover_day: s.lastRolloverDay ?? null,
    coach_banner_dismissed: !!s.coachBannerDismissed,
    drift_dismissed: !!s.driftDismissed,
    updated_at: new Date().toISOString(),
  };
}

export function fromUserStateRow(r: Rec): Partial<LivaState> {
  return {
    onboarded: r.onboarded as boolean,
    settings: r.settings as LivaState["settings"],
    calendarConnected: r.calendar_connected as boolean,
    workspaceFilter: r.workspace_filter as string,
    streak: {
      days: r.streak_days as number,
      lastDay: (r.streak_last_day as string | null) ?? undefined,
    },
    lastRolloverDay: (r.last_rollover_day as string | null) ?? undefined,
    coachBannerDismissed: r.coach_banner_dismissed as boolean,
    driftDismissed: r.drift_dismissed as boolean,
  };
}

export const seasonToRow = (s: LivaState["season"], userId: string): Rec => ({
  user_id: userId,
  id: s.id,
  name: s.name,
  start_date: s.startDate,
  end_date: s.endDate,
});

export const seasonFromRow = (r: Rec): LivaState["season"] => ({
  id: r.id as string,
  name: r.name as string,
  startDate: r.start_date as string,
  endDate: r.end_date as string,
});
