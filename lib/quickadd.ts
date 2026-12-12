import * as chrono from "chrono-node";
import { addDays, setHours, setMinutes, startOfDay } from "date-fns";
import type { Goal, Priority, Workspace } from "./types";

export type TokenKind = "date" | "time" | "priority" | "estimate" | "workspace" | "goal";
export interface Token {
  start: number;
  end: number;
  kind: TokenKind;
  text: string;
}

export interface QuickAddResult {
  title: string;
  dueAt?: Date;
  dueHasTime: boolean;
  priority?: Priority;
  estimateMin?: number;
  /** Length of a typed time range ("1pm-3pm" → 120). */
  rangeMin?: number;
  workspaceId?: string;
  goalId?: string;
  tokens: Token[];
}

interface Ctx {
  now: Date;
  workspaces: Pick<Workspace, "id" | "name">[];
  goals: Pick<Goal, "id" | "title">[];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Client-side quick-add parser (DEV-HANDOFF §6.1). Pure and fast; safe to call on every keystroke. */
export function parseQuickAdd(input: string, ctx: Ctx): QuickAddResult {
  const tokens: Token[] = [];
  let work = input;
  const blank = (start: number, end: number, kind: TokenKind) => {
    tokens.push({ start, end, kind, text: input.slice(start, end) });
    work = work.slice(0, start) + " ".repeat(end - start) + work.slice(end);
  };

  const result: QuickAddResult = { title: "", dueHasTime: false, tokens };

  // priority: !high !h !med !low, or bare high/urgent at the end
  for (const m of work.matchAll(/(^|\s)(![a-z]+)(?=\s|$)/gi)) {
    const word = m[2].slice(1).toLowerCase();
    const p: Priority | undefined = /^(h|high|urgent)$/.test(word)
      ? "high"
      : /^(m|med|medium)$/.test(word)
        ? "medium"
        : /^(l|low)$/.test(word)
          ? "low"
          : undefined;
    if (p) {
      result.priority = p;
      blank(m.index! + m[1].length, m.index! + m[1].length + m[2].length, "priority");
    }
  }
  if (!result.priority) {
    const m = /(^|\s)(high|urgent)\s*$/i.exec(work);
    if (m && work.trim().split(/\s+/).length > 1) {
      result.priority = "high";
      blank(m.index + m[1].length, m.index + m[1].length + m[2].length, "priority");
    }
  }

  // estimate: 30m, 1h, 1.5h
  const est = /(^|\s)(\d+(?:\.\d+)?)\s?(m|min|mins|h|hr|hrs)(?=\s|$)/i.exec(work);
  if (est) {
    const n = parseFloat(est[2]);
    result.estimateMin = /^h/i.test(est[3]) ? Math.round(n * 60) : Math.round(n);
    blank(est.index + est[1].length, est.index + est[0].length, "estimate");
  }

  // #workspace, @goal
  for (const m of work.matchAll(/(^|\s)#([\w-]+)/g)) {
    const key = slug(m[2]);
    const ws = ctx.workspaces.find((w) => slug(w.name) === key || slug(w.name).includes(key));
    if (ws) {
      result.workspaceId = ws.id;
      blank(m.index! + m[1].length, m.index! + m[0].length, "workspace");
    }
  }
  for (const m of work.matchAll(/(^|\s)@([\w-]+)/g)) {
    const key = slug(m[2]);
    const g = ctx.goals.find((x) => slug(x.title).includes(key));
    if (g) {
      result.goalId = g.id;
      blank(m.index! + m[1].length, m.index! + m[0].length, "goal");
    }
  }

  // tmr / tmrw are not understood by chrono
  let baseDate: Date | undefined;
  const tmr = /(^|\s)(tmr|tmrw)(?=\s|$)/i.exec(work);
  if (tmr) {
    baseDate = addDays(startOfDay(ctx.now), 1);
    blank(tmr.index + tmr[1].length, tmr.index + tmr[0].length, "date");
  }

  // numeric dates are day/month (15/1); chrono's default reads them month-first
  const slash = /(^|\s)(\d{1,2})\/(\d{1,2})(?=\s|$)/.exec(work);
  if (slash) {
    const day = Number(slash[2]);
    const month = Number(slash[3]) - 1;
    if (month >= 0 && month < 12 && day >= 1 && day <= 31) {
      let d = new Date(ctx.now.getFullYear(), month, day);
      if (startOfDay(d) < startOfDay(ctx.now)) d = new Date(ctx.now.getFullYear() + 1, month, day);
      baseDate = d;
      blank(slash.index + slash[1].length, slash.index + slash[0].length, "date");
    }
  }

  // dates and times
  for (const r of chrono.en.parse(work, ctx.now, { forwardDate: true })) {
    const hasDay =
      r.start.isCertain("day") || r.start.isCertain("weekday") || r.start.isCertain("month");
    const hasTime = r.start.isCertain("hour");
    const text = r.text;
    // skip lone tiny numbers chrono might misread as years/hours without context
    if (!hasDay && !hasTime) continue;
    let d = r.start.date();
    if (!hasDay && baseDate) {
      d = setMinutes(setHours(baseDate, d.getHours()), d.getMinutes());
    }
    if (
      !hasDay &&
      !baseDate &&
      hasTime &&
      d.getTime() < ctx.now.getTime() &&
      d.getDate() === ctx.now.getDate()
    ) {
      // "9am" typed at 3pm means tomorrow? keep today; the due chip will show overdue.
    }
    result.dueAt = d;
    result.dueHasTime = hasTime;
    if (hasTime && r.end?.isCertain("hour")) {
      let end = r.end.date();
      if (!hasDay && baseDate)
        end = setMinutes(setHours(baseDate, end.getHours()), end.getMinutes());
      let mins = Math.round((end.getTime() - d.getTime()) / 60000);
      if (mins <= 0) mins += 24 * 60; // "10pm-1am"
      if (mins > 0 && mins <= 16 * 60) result.rangeMin = mins;
    }
    const start = r.index;
    const end = r.index + text.length;
    if (hasDay && hasTime) {
      // keep a single token so highlighting is contiguous
      blank(start, end, "date");
    } else {
      blank(start, end, hasTime ? "time" : "date");
    }
  }
  if (!result.dueAt && baseDate) {
    result.dueAt = baseDate;
    result.dueHasTime = false;
  }

  result.title = work.replace(/\s+/g, " ").trim();
  tokens.sort((a, b) => a.start - b.start);
  return result;
}
