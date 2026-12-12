import { addDays, format } from "date-fns";
import type { CalendarEvent, EventColor, EventKind, GoogleRef } from "../types";

/** Pure conversions between Google Calendar API objects and Liva events (no network here). */

export interface GCalendar {
  id: string;
  summary?: string;
  summaryOverride?: string;
  backgroundColor?: string;
  accessRole?: "freeBusyReader" | "reader" | "writer" | "owner";
  primary?: boolean;
  selected?: boolean;
  hidden?: boolean;
}

interface GTime {
  date?: string;
  dateTime?: string;
  timeZone?: string;
}

export interface GEvent {
  id: string;
  etag?: string;
  status?: string;
  summary?: string;
  description?: string;
  colorId?: string;
  start?: GTime;
  end?: GTime;
  eventType?: string;
  hangoutLink?: string;
  conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
  attendees?: {
    email?: string;
    displayName?: string;
    self?: boolean;
    resource?: boolean;
    responseStatus?: string;
  }[];
  organizer?: { self?: boolean };
  guestsCanModify?: boolean;
  locked?: boolean;
  privateCopy?: boolean;
  reminders?: { useDefault?: boolean; overrides?: { method?: string; minutes?: number }[] };
  extendedProperties?: { private?: Record<string, string> };
}

// Google's event colour ids ↔ Liva's palette
const FROM_COLOR_ID: Record<string, EventColor> = {
  "1": "violet",
  "2": "green",
  "3": "violet",
  "4": "red",
  "5": "orange",
  "6": "orange",
  "7": "blue",
  "8": "gray",
  "9": "blue",
  "10": "green",
  "11": "red",
};
const TO_COLOR_ID: Record<EventColor, string> = {
  gray: "8",
  violet: "3",
  blue: "9",
  green: "10",
  red: "11",
  orange: "6",
};

/** Nearest Liva colour for a calendar's hex colour. */
export function colorFromHex(hex?: string): EventColor {
  const m = hex?.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return "blue";
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 0.12) return "gray";
  const d = max - min;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h < 20 || h >= 330) return "red";
  if (h < 70) return "orange";
  if (h < 170) return "green";
  if (h < 250) return "blue";
  return "violet";
}

/** Short, stable id fragment for a calendar id (they are long e-mail-like strings). */
export function shortHash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const localDate = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const initials = (name: string) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
const ATTENDEE_COLORS: EventColor[] = ["blue", "green", "orange", "violet", "red"];

/** Liva fields kept in Google's private extended properties so they survive the round trip. */
export function livaMeta(e: CalendarEvent): Record<string, string> {
  const m: Record<string, string> = {
    livaId: e.id,
    kind: e.kind,
    protected: e.protected ? "1" : "0",
    focusMode: e.focusMode ? "1" : "0",
  };
  if (e.taskId) m.taskId = e.taskId;
  if (e.goalId) m.goalId = e.goalId;
  return m;
}

/** Google event → Liva event. Returns null for events Liva shouldn't show. */
export function fromGoogle(g: GEvent, cal: GCalendar): CalendarEvent | null {
  if (g.status === "cancelled" || !g.start || !g.end) return null;
  if (g.eventType === "workingLocation") return null;
  if (g.attendees?.some((a) => a.self && a.responseStatus === "declined")) return null;

  const meta = g.extendedProperties?.private ?? {};
  const allDay = Boolean(g.start.date);
  const start = allDay ? localDate(g.start.date!) : new Date(g.start.dateTime!);
  // Google's all-day end is exclusive; Liva stores the last day
  const end = allDay ? addDays(localDate(g.end.date!), -1) : new Date(g.end.dateTime!);
  if (Number.isNaN(+start) || Number.isNaN(+end)) return null;

  const people = (g.attendees ?? []).filter((a) => !a.resource);
  const others = people.filter((a) => !a.self);
  const kind = (meta.kind as EventKind | undefined) ?? (others.length ? "meeting" : "personal");
  const canWrite = cal.accessRole === "owner" || cal.accessRole === "writer";
  const notOrganizer = Boolean(g.organizer && !g.organizer.self && !g.guestsCanModify);
  const google: GoogleRef = {
    calendarId: cal.id,
    eventId: g.id,
    etag: g.etag,
    calendarName: cal.summaryOverride ?? cal.summary,
    readOnly: !canWrite || notOrganizer || Boolean(g.locked || g.privateCopy),
  };
  const alert = g.reminders?.overrides?.find((o) => o.method === "popup")?.minutes;

  return {
    id: meta.livaId || (cal.primary ? `g-${g.id}` : `g-${shortHash(cal.id)}-${g.id}`),
    title: g.summary?.trim() || "(No title)",
    start: start.toISOString(),
    end: (end < start ? start : end).toISOString(),
    allDay,
    kind,
    color: (g.colorId && FROM_COLOR_ID[g.colorId]) || colorFromHex(cal.backgroundColor),
    ...(meta.goalId ? { goalId: meta.goalId } : {}),
    ...(meta.taskId ? { taskId: meta.taskId } : {}),
    protected: meta.protected === "1",
    focusMode: meta.focusMode === "1",
    ...(alert !== undefined ? { alertMinBefore: alert } : {}),
    ...(people.length
      ? {
          attendees: people.slice(0, 8).map((a, i) => {
            const name = a.displayName || a.email?.split("@")[0] || "Guest";
            return { name, initials: initials(name), color: ATTENDEE_COLORS[i % 5] };
          }),
        }
      : {}),
    ...(g.hangoutLink || g.conferenceData?.entryPoints?.some((p) => p.entryPointType === "video")
      ? {
          joinUrl:
            g.hangoutLink ??
            g.conferenceData!.entryPoints!.find((p) => p.entryPointType === "video")!.uri,
        }
      : {}),
    ...(g.description ? { note: g.description } : {}),
    google,
  };
}

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function times(e: CalendarEvent): { start: GTime; end: GTime } {
  if (e.allDay)
    return {
      start: { date: format(new Date(e.start), "yyyy-MM-dd") },
      end: { date: format(addDays(new Date(e.end), 1), "yyyy-MM-dd") },
    };
  return {
    start: { dateTime: new Date(e.start).toISOString(), timeZone: tz() },
    end: { dateTime: new Date(e.end).toISOString(), timeZone: tz() },
  };
}

const reminders = (e: CalendarEvent) =>
  e.alertMinBefore === undefined
    ? { useDefault: true }
    : { useDefault: false, overrides: [{ method: "popup", minutes: e.alertMinBefore }] };

/** Full body for creating a Liva event in Google. */
export function toGoogle(e: CalendarEvent): Record<string, unknown> {
  return {
    summary: e.title,
    ...(e.note ? { description: e.note } : {}),
    ...times(e),
    colorId: TO_COLOR_ID[e.color],
    reminders: reminders(e),
    extendedProperties: { private: livaMeta(e) },
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Only what changed between two versions of an event, as a Google PATCH body (null = nothing). */
export function patchBody(prev: CalendarEvent, cur: CalendarEvent): Record<string, unknown> | null {
  const b: Record<string, unknown> = {};
  if (prev.title !== cur.title) b.summary = cur.title;
  if ((prev.note ?? "") !== (cur.note ?? "")) b.description = cur.note ?? "";
  if (prev.start !== cur.start || prev.end !== cur.end || prev.allDay !== cur.allDay)
    Object.assign(b, times(cur));
  if (prev.color !== cur.color) b.colorId = TO_COLOR_ID[cur.color];
  if (prev.alertMinBefore !== cur.alertMinBefore) b.reminders = reminders(cur);
  if (!same(livaMeta(prev), livaMeta(cur))) b.extendedProperties = { private: livaMeta(cur) };
  return Object.keys(b).length ? b : null;
}
