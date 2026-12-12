"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useStore, type LivaState } from "../store";
import { stopGoogleSync } from "../google/sync";
import { getSupabase } from "./client";
import {
  fromRow,
  fromUserStateRow,
  seasonFromRow,
  seasonToRow,
  TABLES,
  toRow,
  toUserStateRow,
} from "./mapping";

const SYNC_USER_KEY = "liva-sync-user";
/** Set while local edits haven't reached the database yet (survives a reload). */
const DIRTY_KEY = "liva-sync-dirty";
const markDirty = () => localStorage.setItem(DIRTY_KEY, "1");
const DEBOUNCE_MS = 600;
const CHUNK = 500;

export type SyncStatus = "off" | "syncing" | "synced" | "error";

type Rec = Record<string, unknown>;
/** table → (row id → serialized row) as last known to be in the database */
type Snapshot = Map<string, Map<string, string>>;

let snapshot: Snapshot = new Map();
let userId: string | null = null;
let unsubscribeStore: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let pushing = false;
let dirtyWhilePushing = false;
let status: SyncStatus = "off";
const listeners = new Set<(s: SyncStatus) => void>();

function setStatus(s: SyncStatus) {
  status = s;
  listeners.forEach((l) => l(s));
}
export const getSyncStatus = () => status;
export function onSyncStatus(fn: (s: SyncStatus) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

const ser = (r: Rec) => JSON.stringify(r, Object.keys(r).sort());

/** Rows the store currently holds, keyed by table then id. */
function currentRows(s: LivaState, uid: string): Map<string, Map<string, Rec>> {
  const out = new Map<string, Map<string, Rec>>();
  for (const spec of TABLES) {
    const m = new Map<string, Rec>();
    for (const item of s[spec.key] as unknown as Rec[]) {
      // events from Google Calendar live in Google; only Liva's own events go to the database
      if (spec.key === "events" && item.google) continue;
      m.set(item.id as string, toRow(spec, item, uid));
    }
    out.set(spec.table, m);
  }
  out.set("seasons", new Map([[s.season.id, seasonToRow(s.season, uid)]]));
  return out;
}

function takeSnapshot(rows: Map<string, Map<string, Rec>>): Snapshot {
  const snap: Snapshot = new Map();
  rows.forEach((m, table) => {
    const t = new Map<string, string>();
    m.forEach((r, id) => t.set(id, ser(r)));
    snap.set(table, t);
  });
  return snap;
}

async function throwOn<T extends { error: { message: string } | null }>(p: PromiseLike<T>) {
  const res = await p;
  if (res.error) throw new Error(res.error.message);
}

/** Pushes every difference between the store and the last-known remote snapshot. */
async function push(sb: SupabaseClient, uid: string) {
  const s = useStore.getState();
  const rows = currentRows(s, uid);
  const tasks: PromiseLike<unknown>[] = [];

  rows.forEach((m, table) => {
    const prev = snapshot.get(table) ?? new Map<string, string>();
    const upserts: Rec[] = [];
    m.forEach((r, id) => {
      if (prev.get(id) !== ser(r)) upserts.push(r);
    });
    const removed = [...prev.keys()].filter((id) => !m.has(id));
    // seasons: the store holds one active season; never delete the previous one remotely
    for (let i = 0; i < upserts.length; i += CHUNK)
      tasks.push(
        throwOn(sb.from(table).upsert(upserts.slice(i, i + CHUNK), { onConflict: "user_id,id" })),
      );
    if (table !== "seasons")
      for (let i = 0; i < removed.length; i += CHUNK)
        tasks.push(
          throwOn(
            sb
              .from(table)
              .delete()
              .eq("user_id", uid)
              .in("id", removed.slice(i, i + CHUNK)),
          ),
        );
  });

  tasks.push(
    throwOn(sb.from("user_state").upsert(toUserStateRow(s, uid), { onConflict: "user_id" })),
  );
  await Promise.all(tasks);
  snapshot = takeSnapshot(rows);
  // only clear if nothing changed while this push was in flight
  if (useStore.getState() === s) localStorage.removeItem(DIRTY_KEY);
}

async function flush() {
  const sb = getSupabase();
  if (!sb || !userId) return;
  if (pushing) {
    dirtyWhilePushing = true;
    return;
  }
  pushing = true;
  setStatus("syncing");
  try {
    await push(sb, userId);
    setStatus("synced");
  } catch (e) {
    console.error("[liva] sync failed", e);
    setStatus("error");
  } finally {
    pushing = false;
    if (dirtyWhilePushing) {
      dirtyWhilePushing = false;
      schedule();
    }
  }
}

function schedule() {
  markDirty();
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), DEBOUNCE_MS);
}

/** Loads the user's rows. Returns false when the account has no data yet. */
async function pull(sb: SupabaseClient, uid: string, apply = true): Promise<boolean> {
  const [state, season, ...tables] = await Promise.all([
    sb.from("user_state").select("*").eq("user_id", uid).maybeSingle(),
    sb.from("seasons").select("*").eq("user_id", uid).limit(1).maybeSingle(),
    ...TABLES.map((t) => sb.from(t.table).select("*").eq("user_id", uid)),
  ]);
  for (const r of [state, season, ...tables]) if (r.error) throw new Error(r.error.message);
  if (!state.data) return false;

  if (!apply) {
    // Remember what the database holds so the next push sends only the differences (incl. deletes).
    const remote = new Map<string, Map<string, Rec>>();
    TABLES.forEach((spec, i) => {
      const m = new Map<string, Rec>();
      for (const r of (tables[i].data ?? []) as Rec[])
        m.set(r.id as string, toRow(spec, fromRow(spec, r), uid));
      remote.set(spec.table, m);
    });
    if (season.data) {
      const se = seasonFromRow(season.data);
      remote.set("seasons", new Map([[se.id, seasonToRow(se, uid)]]));
    }
    snapshot = takeSnapshot(remote);
    return true;
  }

  const patch: Rec = { ...fromUserStateRow(state.data) };
  if (season.data) patch.season = seasonFromRow(season.data);
  TABLES.forEach((spec, i) => {
    patch[spec.key] = ((tables[i].data ?? []) as Rec[]).map((r) => fromRow(spec, r));
  });
  // tasks/messages/milestones carry an order the UI relies on
  (patch.tasks as { sortOrder: number }[]).sort((a, b) => a.sortOrder - b.sortOrder);
  (patch.messages as { createdAt: string }[]).sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  (patch.milestones as { order: number }[]).sort((a, b) => a.order - b.order);
  // keep the Google Calendar events this browser already has (they're not in the database)
  const google = useStore.getState().events.filter((e) => e.google);
  const ids = new Set(google.map((e) => e.id));
  patch.events = [...(patch.events as { id: string }[]).filter((e) => !ids.has(e.id)), ...google];

  useStore.setState(patch as Partial<LivaState>);
  snapshot = takeSnapshot(currentRows(useStore.getState(), uid));
  return true;
}

/** Call when a session appears. Idempotent per user. */
let starting: { uid: string; p: Promise<void> } | null = null;
export function startSync(uid: string): Promise<void> {
  if (starting?.uid === uid) return starting.p;
  const p = doStart(uid);
  starting = { uid, p };
  return p;
}

async function doStart(uid: string) {
  const sb = getSupabase();
  if (!sb) return;
  stopSync();
  userId = uid;
  setStatus("syncing");
  try {
    // another account used this browser before: don't leak its cached data into this one
    const last = localStorage.getItem(SYNC_USER_KEY);
    if (last && last !== uid) {
      useStore.getState().resetLocal();
      localStorage.removeItem(DIRTY_KEY);
    }
    localStorage.setItem(SYNC_USER_KEY, uid);

    // Edits made just before a reload/close may not have been sent: send them instead of
    // overwriting them with older database rows.
    const unsent = last === uid && localStorage.getItem(DIRTY_KEY) === "1";
    const hadRemote = await pull(sb, uid, !unsent);
    if (!hadRemote) snapshot = new Map(); // new account → first push uploads everything
    if (!hadRemote || unsent) await push(sb, uid);
    setStatus("synced");
  } catch (e) {
    console.error("[liva] initial sync failed", e);
    setStatus("error");
  }
  if (userId !== uid) return; // signed out meanwhile
  window.addEventListener("pagehide", flushNow);
  document.addEventListener("visibilitychange", flushNow);
  let prev = useStore.getState();
  unsubscribeStore = useStore.subscribe((next) => {
    // ignore pure-UI churn (toasts, ready flag)
    if (next === prev) return;
    const changed = (Object.keys(next) as (keyof LivaState)[]).some(
      (k) =>
        typeof next[k] !== "function" && k !== "toasts" && k !== "ready" && next[k] !== prev[k],
    );
    prev = next;
    if (changed) schedule();
  });
}

/** Send pending edits right away when the tab is hidden or closing. */
function flushNow(e: Event) {
  if (e.type === "visibilitychange" && document.visibilityState === "visible") return;
  if (localStorage.getItem(DIRTY_KEY) !== "1") return;
  clearTimeout(timer);
  void flush();
}

export function stopSync() {
  window.removeEventListener("pagehide", flushNow);
  document.removeEventListener("visibilitychange", flushNow);
  clearTimeout(timer);
  unsubscribeStore?.();
  unsubscribeStore = null;
  userId = null;
  starting = null;
  snapshot = new Map();
  setStatus("off");
}

export async function signOut() {
  const sb = getSupabase();
  if (userId) await flush();
  stopGoogleSync(); // before the local reset below, so nothing from it reaches Google
  stopSync();
  localStorage.removeItem(SYNC_USER_KEY);
  localStorage.removeItem(DIRTY_KEY);
  useStore.getState().resetLocal();
  await sb?.auth.signOut();
}
