"use client";

import { addDays, startOfWeek } from "date-fns";
import { useStore } from "../store";
import type { CalendarEvent } from "../types";
import { getAccessToken, invalidateToken, NotConnected, useGoogle } from "./auth";
import { googleBridge } from "./bridge";
import { fromGoogle, patchBody, toGoogle, type GCalendar, type GEvent } from "./calendar";

/**
 * Keeps Liva's calendar and Google Calendar in step.
 * - Pull: every 5 min, on tab focus and after connecting, Google's events replace the
 *   Google-linked events in the store (Google is their source of truth).
 * - Push: edits to a Google-linked event are PATCHed; events created in Liva while
 *   connected are created in your primary Google calendar; explicit deletes are DELETEd.
 */

const API = "https://www.googleapis.com/calendar/v3";
const REFRESH_MS = 5 * 60_000;

class GoogleError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function gfetch<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const t = await getAccessToken();
  const r = await fetch(API + path, {
    ...init,
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
  });
  if (r.status === 401 && retry) {
    invalidateToken();
    return gfetch(path, init, false);
  }
  if (r.status === 204) return null as T;
  const body = (await r.json().catch(() => null)) as { error?: { message?: string } } | null;
  if (!r.ok) throw new GoogleError(r.status, body?.error?.message ?? r.statusText);
  return body as T;
}

const enc = encodeURIComponent;

async function listCalendars(): Promise<GCalendar[]> {
  const out: GCalendar[] = [];
  let page: string | undefined;
  do {
    const q = new URLSearchParams({
      minAccessRole: "reader",
      ...(page ? { pageToken: page } : {}),
    });
    const r = await gfetch<{ items?: GCalendar[]; nextPageToken?: string }>(
      `/users/me/calendarList?${q}`,
    );
    out.push(...(r.items ?? []));
    page = r.nextPageToken;
  } while (page);
  // the calendars you've ticked in Google Calendar
  return out.filter((c) => c.primary || (c.selected !== false && !c.hidden));
}

async function listEvents(cal: GCalendar, min: Date, max: Date): Promise<GEvent[]> {
  const out: GEvent[] = [];
  let page: string | undefined;
  do {
    const q = new URLSearchParams({
      singleEvents: "true",
      orderBy: "startTime",
      timeMin: min.toISOString(),
      timeMax: max.toISOString(),
      maxResults: "2500",
      ...(page ? { pageToken: page } : {}),
    });
    const r = await gfetch<{ items?: GEvent[]; nextPageToken?: string }>(
      `/calendars/${enc(cal.id)}/events?${q}`,
    );
    out.push(...(r.items ?? []));
    page = r.nextPageToken;
  } while (page);
  return out;
}

// ── state ──────────────────────────────────────────────────────────────────

/** Google-linked events as last agreed with Google, by Liva id. */
let agreed = new Map<string, CalendarEvent>();
let applying = false;
let writes = 0;
let refreshAgain = false;
let running = false;
let unsub: (() => void) | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let lastFocusRefresh = 0;

const toast = (m: string) => useStore.getState().toast(m);

/** Change store events without triggering our own write-back. */
function applyEvents(fn: (events: CalendarEvent[]) => CalendarEvent[]) {
  applying = true;
  try {
    useStore.setState((s) => ({ events: fn(s.events) }));
  } finally {
    applying = false;
  }
}
const patchLocal = (id: string, patch: Partial<CalendarEvent>) =>
  applyEvents((evs) => evs.map((e) => (e.id === id ? { ...e, ...patch } : e)));
const current = (id: string) => useStore.getState().events.find((e) => e.id === id);

async function track<T>(p: Promise<T>): Promise<T> {
  writes++;
  try {
    return await p;
  } finally {
    writes--;
    if (writes === 0 && refreshAgain) {
      refreshAgain = false;
      void refreshGoogle();
    }
  }
}

function failed(what: string, e: unknown) {
  if (e instanceof NotConnected) return;
  console.error("[liva] google", what, e);
  toast(`Couldn't ${what} in Google Calendar — showing Google's version`);
  void refreshGoogle();
}

// ── push ───────────────────────────────────────────────────────────────────

async function create(e: CalendarEvent) {
  const { google: _drop, ...plain } = e;
  void _drop;
  patchLocal(e.id, { google: { calendarId: "primary", eventId: "", pending: true } });
  try {
    const g = await track(
      gfetch<GEvent>(`/calendars/primary/events`, {
        method: "POST",
        body: JSON.stringify(toGoogle(plain)),
      }),
    );
    const mapped = fromGoogle(g, { id: "primary", primary: true, accessRole: "owner" });
    const now = current(e.id);
    if (!mapped) return;
    if (!now) {
      // deleted in Liva while Google was still creating it
      void remove({ ...plain, google: mapped.google } as CalendarEvent);
      return;
    }
    const linked = { ...now, google: mapped.google };
    patchLocal(e.id, { google: mapped.google });
    agreed.set(e.id, { ...plain, google: mapped.google });
    // edited while it was being created → send the difference
    if (patchBody(plain as CalendarEvent, now)) void update(agreed.get(e.id)!, linked);
  } catch (err) {
    if (current(e.id)) patchLocal(e.id, { google: undefined });
    if (!(err instanceof NotConnected)) {
      console.error("[liva] google create", err);
      toast(`Couldn't add “${e.title}” to Google Calendar — it's kept in Liva`);
    }
  }
}

async function update(prev: CalendarEvent, cur: CalendarEvent) {
  const g = cur.google!;
  const body = patchBody(prev, cur);
  agreed.set(cur.id, cur);
  if (!body) return;
  try {
    const res = await track(
      gfetch<GEvent>(`/calendars/${enc(g.calendarId)}/events/${enc(g.eventId)}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    );
    const now = current(cur.id);
    if (now?.google) patchLocal(cur.id, { google: { ...now.google, etag: res.etag } });
  } catch (err) {
    if (err instanceof GoogleError && (err.status === 404 || err.status === 410)) {
      // gone in Google (deleted elsewhere): re-create it from Liva's copy
      agreed.delete(cur.id);
      void create(cur);
      return;
    }
    failed(`update “${cur.title}”`, err);
  }
}

async function remove(e: CalendarEvent) {
  agreed.delete(e.id);
  const g = e.google!;
  try {
    await track(
      gfetch(`/calendars/${enc(g.calendarId)}/events/${enc(g.eventId)}`, { method: "DELETE" }),
    );
  } catch (err) {
    if (err instanceof GoogleError && (err.status === 404 || err.status === 410)) return;
    failed(`delete “${e.title}”`, err);
  }
}

/** Edits to events already linked to Google → PATCH (creates/deletes come via the bridge). */
function onLocalChange(events: CalendarEvent[]) {
  for (const e of events) {
    const g = e.google;
    if (!g || g.pending || !g.eventId) continue;
    const prev = agreed.get(e.id);
    if (!prev || prev === e || !patchBody(prev, e)) continue;
    if (g.readOnly) {
      patchLocal(e.id, prev); // can't change someone else's event
      toast(`“${e.title}” belongs to ${g.calendarName ?? "a calendar"} you can't edit`);
      continue;
    }
    void update(prev, e);
  }
}

// ── pull ───────────────────────────────────────────────────────────────────

/** Fetches Google's events (2 weeks back → 3 months ahead) into the calendar. */
export async function refreshGoogle(): Promise<void> {
  if (!running) return;
  if (writes > 0) {
    refreshAgain = true;
    return;
  }
  useGoogle.setState({ syncing: true });
  try {
    const now = new Date();
    const min = addDays(startOfWeek(now, { weekStartsOn: 1 }), -14);
    const max = addDays(now, 92);
    const cals = await listCalendars();
    const lists = await Promise.all(cals.map((c) => listEvents(c, min, max)));
    if (!running) return;
    if (writes > 0) {
      refreshAgain = true; // a local edit started meanwhile; don't overwrite it
      return;
    }
    const byId = new Map<string, CalendarEvent>();
    cals.forEach((c, i) => {
      for (const g of lists[i]) {
        const e = fromGoogle(g, c);
        // an event on several of your calendars: keep the editable / first copy
        if (e && (!byId.has(e.id) || byId.get(e.id)!.google?.readOnly)) byId.set(e.id, e);
      }
    });
    applyEvents((evs) => [
      ...evs.filter((e) => !e.google || (e.google.pending && !byId.has(e.id))),
      ...byId.values(),
    ]);
    agreed = new Map(byId);
    useGoogle.setState({ lastSyncAt: Date.now(), error: undefined });
  } catch (err) {
    if (!(err instanceof NotConnected)) {
      console.error("[liva] google refresh", err);
      useGoogle.setState({ error: "Couldn't reach Google Calendar. Liva will retry." });
    }
  } finally {
    useGoogle.setState({ syncing: false });
  }
}

const onFocus = () => {
  if (Date.now() - lastFocusRefresh < 60_000) return;
  lastFocusRefresh = Date.now();
  void refreshGoogle();
};

export function startGoogleSync() {
  stopGoogleSync();
  running = true;
  const evs = useStore.getState().events;
  agreed = new Map(evs.filter((e) => e.google?.eventId).map((e) => [e.id, e]));
  googleBridge.onCreate = (e) => {
    // new in Liva, or a deleted Google event brought back with Undo
    if (!e.google || (!agreed.has(e.id) && !e.google.readOnly && e.google.eventId)) void create(e);
  };
  googleBridge.onDelete = (e) => {
    if (e.google?.eventId && !e.google.readOnly) void remove(e);
    else agreed.delete(e.id);
  };
  unsub = useStore.subscribe((s, prev) => {
    if (s.events !== prev.events && !applying) onLocalChange(s.events);
  });
  timer = setInterval(() => void refreshGoogle(), REFRESH_MS);
  window.addEventListener("focus", onFocus);
  void refreshGoogle();
}

export function stopGoogleSync() {
  running = false;
  unsub?.();
  unsub = null;
  clearInterval(timer);
  if (typeof window !== "undefined") window.removeEventListener("focus", onFocus);
  googleBridge.onCreate = () => {};
  googleBridge.onDelete = () => {};
}
