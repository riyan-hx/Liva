import { beforeEach, expect, test, vi } from "vitest";

vi.setConfig({ testTimeout: 20_000 }); // first import of the store is slow under a full parallel run

/** Tiny in-memory stand-in for the Supabase tables the sync uses. */
const db = new Map<string, Map<string, Record<string, unknown>>>();
const table = (t: string) => {
  if (!db.has(t)) db.set(t, new Map());
  return db.get(t)!;
};
const keyOf = (t: string, r: Record<string, unknown>) =>
  t === "user_state" ? String(r.user_id) : String(r.id);

function query(t: string) {
  const filters: [string, unknown][] = [];
  let ids: string[] | null = null;
  let op: "select" | "delete" = "select";
  const rows = () =>
    [...table(t).values()].filter(
      (r) => filters.every(([c, v]) => r[c] === v) && (!ids || ids.includes(String(r.id))),
    );
  const run = () => {
    if (op === "delete") for (const r of rows()) table(t).delete(keyOf(t, r));
    return { data: op === "select" ? rows() : null, error: null };
  };
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => (filters.push([c, v]), q),
    in: (_c: string, v: string[]) => ((ids = v), q),
    limit: () => q,
    delete: () => ((op = "delete"), q),
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    upsert: async (r: Record<string, unknown> | Record<string, unknown>[]) => {
      for (const x of Array.isArray(r) ? r : [r]) table(t).set(keyOf(t, x), structuredClone(x));
      return { data: null, error: null };
    },
    then: (res: (v: unknown) => unknown) => Promise.resolve(run()).then(res),
  };
  return q;
}

vi.mock("@/lib/supabase/client", () => ({
  supabaseConfigured: true,
  getSupabase: () => ({ from: query, auth: { signOut: async () => ({}) } }),
}));

const UID = "user-1";

async function freshModules() {
  vi.resetModules();
  const store = await import("@/lib/store");
  const sync = await import("@/lib/supabase/sync");
  return { useStore: store.useStore, sync };
}

beforeEach(() => {
  db.clear();
  localStorage.clear();
});

test("first sign-in uploads local data; a reload with no pending edits loads from the database", async () => {
  let m = await freshModules();
  m.useStore.getState().startFresh();
  m.useStore.getState().addTask({ title: "A" });
  await m.sync.startSync(UID);
  expect([...table("tasks").values()].map((r) => r.title)).toEqual(["A"]);
  m.sync.stopSync();

  // Another device changed the database meanwhile.
  table("tasks").set("remote", { ...[...table("tasks").values()][0], id: "remote", title: "B" });

  m = await freshModules(); // "refresh": local storage persists, module state resets
  await m.sync.startSync(UID);
  expect(
    m.useStore
      .getState()
      .tasks.map((t) => t.title)
      .sort(),
  ).toEqual(["A", "B"]);
  m.sync.stopSync();
});

test("edits made just before a refresh are sent, not overwritten — including deletes", async () => {
  let m = await freshModules();
  m.useStore.getState().startFresh();
  const keep = m.useStore.getState().addTask({ title: "Keep" });
  const drop = m.useStore.getState().addTask({ title: "Drop" });
  await m.sync.startSync(UID);
  expect(table("tasks").size).toBe(2);

  // Edit, then "refresh" before the debounced push fires.
  m.useStore.getState().addTask({ title: "Added right before refresh" });
  m.useStore.getState().deleteTask(drop.id);
  m.sync.stopSync();
  expect(localStorage.getItem("liva-sync-dirty")).toBe("1");

  m = await freshModules();
  await m.sync.startSync(UID);
  const titles = (rows: { title: unknown }[]) => rows.map((r) => r.title).sort();
  expect(titles(m.useStore.getState().tasks)).toEqual(["Added right before refresh", "Keep"]);
  expect(titles([...table("tasks").values()] as { title: unknown }[])).toEqual([
    "Added right before refresh",
    "Keep",
  ]);
  expect(table("tasks").has(keep.id)).toBe(true);
  expect(localStorage.getItem("liva-sync-dirty")).toBeNull();
  m.sync.stopSync();
});
