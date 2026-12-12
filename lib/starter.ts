import {
  addDays,
  addWeeks,
  isSunday,
  setHours,
  setMinutes,
  startOfDay,
  startOfWeek,
} from "date-fns";
import type {
  CalendarEvent,
  Channel,
  ContentPost,
  EventColor,
  EventKind,
  Goal,
  Milestone,
  Note,
  Season,
  Task,
} from "./types";

/** Bump to offer an updated starter plan to accounts that already got one. */
export const STARTER_VERSION = 2;

/** Ids the built-in demo used ("t3", "e12", "g-evo", "season-1"…); ids Liva makes look different. */
export const isDemoId = (id: string) =>
  /^[a-z]{1,3}\d+$/.test(id) || /^(g-(evo|psy|run)|season-|th\d|pi\d)/.test(id);

export interface Starter {
  season: Season;
  goals: Goal[];
  milestones: Milestone[];
  tasks: Task[];
  events: CalendarEvent[];
  notes: Note[];
  posts: ContentPost[];
}

const iso = (d: Date) => d.toISOString();
const at = (day: Date, h: number, m = 0) => setMinutes(setHours(startOfDay(day), h), m);

/**
 * A real first season for Riyan: four goals (Evo launch, studio retainers, final-year project,
 * posting), this week's first steps, and a weekly rhythm on the calendar for the next 7 days.
 */
export function buildStarter(
  now: Date,
  ctx: { channels: Channel[]; uid: () => string; busy: { start: string; end: string }[] },
): Starter {
  const { uid } = ctx;
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const today = startOfDay(now);
  const season: Season = {
    id: "season-1",
    name: "Season 1 · Launch & graduate",
    startDate: iso(monday),
    endDate: iso(addWeeks(monday, 12)),
  };

  const goal = (
    workspaceId: string,
    title: string,
    color: EventColor,
    metric: Goal["metric"],
    cadence: Goal["cadence"],
  ): Goal => ({ id: uid(), seasonId: season.id, workspaceId, title, color, metric, cadence });
  const evo = goal(
    "ws-ai",
    "Launch Lumid Evo v1",
    "violet",
    { label: "milestones done", current: 0, target: 5, unit: "milestones" },
    { sessionsPerWeek: 4, hoursPerWeek: 8 },
  );
  const studio = goal(
    "ws-studio",
    "Grow LUMID Studio retainers",
    "red",
    { label: "milestones done", current: 0, target: 4, unit: "milestones" },
    { sessionsPerWeek: 3, hoursPerWeek: 6 },
  );
  const fyp = goal(
    "ws-college",
    "Finish the final-year project",
    "green",
    { label: "milestones done", current: 0, target: 4, unit: "milestones" },
    { sessionsPerWeek: 3, hoursPerWeek: 6 },
  );
  const posts = goal(
    "ws-personal",
    "Post 3 times a week",
    "orange",
    { label: "posts published", current: 0, target: 36, unit: "posts" },
    { sessionsPerWeek: 3, hoursPerWeek: 3 },
  );
  const panelDay = new Date(now.getFullYear(), 11, 20);
  if (startOfDay(panelDay) < startOfDay(now)) panelDay.setFullYear(panelDay.getFullYear() + 1);
  const panel = goal(
    "ws-ai",
    "Host the Lumid AI panel discussion (20 Dec)",
    "blue",
    { label: "milestones done", current: 0, target: 5, unit: "milestones" },
    { sessionsPerWeek: 3, hoursPerWeek: 5 },
  );
  const goals = [panel, evo, studio, fyp, posts];
  const daysBefore = (n: number) => addDays(panelDay, -n);

  const ms = (g: Goal, titles: [string, number][]) =>
    titles.map(([title, week], order): Milestone => ({
      id: uid(),
      goalId: g.id,
      title,
      done: false,
      order,
      dueDate: iso(addDays(addWeeks(monday, week), 4)),
    }));
  const panelMs: Milestone[] = (
    [
      ["Lock the venue, date and AV", 7],
      ["Confirm 3–4 panelists and a moderator", 6],
      ["Invite and confirm 25 guests", 4],
      ["Slides, run of show and signage ready", 1],
      ["Panel day, then thank-yous and clips", 0],
    ] as [string, number][]
  ).map(([title, before], order) => ({
    id: uid(),
    goalId: panel.id,
    title,
    done: false,
    order,
    dueDate: iso(daysBefore(before)),
  }));
  const milestones = [
    ...panelMs,
    ...ms(evo, [
      ["Finish the psychologist validation interviews", 2],
      ["Lock v1 scope and the launch date", 3],
      ["Private beta with the first users", 6],
      ["Fix the top beta issues", 9],
      ["Public launch", 11],
    ]),
    ...ms(studio, [
      ["List every client, deliverable and retainer date", 0],
      ["Send proposals to 3 prospects", 3],
      ["Sign 1 new retainer", 7],
      ["Package the studio offer and pricing", 10],
    ]),
    ...ms(fyp, [
      ["Write down every project deadline", 0],
      ["Finish the project report draft", 5],
      ["Seminar done", 8],
      ["Final submission", 11],
    ]),
  ];

  let order = -100;
  const task = (
    title: string,
    workspaceId: string,
    due: Date | null,
    opts: Partial<Task> = {},
  ): Task => ({
    id: uid(),
    title,
    workspaceId,
    priority: "medium",
    status: "not_started",
    dueAt: due ? iso(due) : undefined,
    dueHasTime: false,
    bucket: due ? "scheduled" : "inbox",
    rolledCount: 0,
    needsDecision: false,
    sortOrder: order++,
    createdAt: iso(now),
    ...opts,
  });
  const tomorrow = addDays(today, 1);
  const in2 = addDays(today, 2);
  const nextSunday = isSunday(today)
    ? addDays(today, 7)
    : addDays(startOfWeek(addDays(today, 7), { weekStartsOn: 1 }), -1);
  const tasks = [
    task("Lock the venue and AV for the panel (25 guests)", "ws-ai", tomorrow, {
      priority: "high",
      estimateMin: 45,
      goalId: panel.id,
    }),
    task("Shortlist 3–4 panelists and a moderator", "ws-ai", tomorrow, {
      priority: "high",
      estimateMin: 30,
      goalId: panel.id,
    }),
    task("Design the panel poster and announcement post", "ws-studio", in2, {
      estimateMin: 90,
      goalId: panel.id,
    }),
    task("Send invites and track RSVPs up to 25", "ws-ai", addDays(today, 3), {
      priority: "high",
      estimateMin: 45,
      goalId: panel.id,
    }),
    task("Write the run of show and moderator questions", "ws-ai", daysBefore(3), {
      estimateMin: 60,
      goalId: panel.id,
    }),
    task("Test slides, mic, signage and seating", "ws-ai", daysBefore(1), {
      estimateMin: 45,
      goalId: panel.id,
    }),
    task("Thank panelists and post the panel clips", "ws-ai", addDays(panelDay, 2), {
      estimateMin: 60,
      goalId: panel.id,
    }),
    task("Write the Evo v1 launch checklist", "ws-ai", today, {
      priority: "high",
      estimateMin: 45,
      goalId: evo.id,
    }),
    task("Book the next psychologist interviews", "ws-ai", tomorrow, {
      estimateMin: 30,
      goalId: evo.id,
    }),
    task("List every client, deliverable and retainer date", "ws-studio", today, {
      priority: "high",
      estimateMin: 30,
      goalId: studio.id,
    }),
    task("Pick 3 prospects for studio proposals", "ws-studio", in2, {
      estimateMin: 30,
      goalId: studio.id,
    }),
    task("Write down every final-year project deadline", "ws-college", tomorrow, {
      priority: "high",
      estimateMin: 20,
      goalId: fyp.id,
    }),
    task("Plan this week's 3 posts", "ws-personal", tomorrow, {
      estimateMin: 30,
      goalId: posts.id,
    }),
    task("Weekly review with Coach", "ws-personal", at(nextSunday, 19), {
      dueHasTime: true,
      estimateMin: 30,
    }),
    task("Put Liva live on lumidliva.app", "ws-ai", null, { priority: "low", estimateMin: 60 }),
  ];

  // calendar: panel prep, a weekly rhythm for the next 2 weeks, free time 11 PM–12:30 AM
  const events: CalendarEvent[] = [];
  const free = (st: Date, e: Date) =>
    !ctx.busy.some((b) => new Date(b.start) < e && st < new Date(b.end)) &&
    !events.some((b) => !b.allDay && new Date(b.start) < e && st < new Date(b.end));
  const block = (
    day: Date,
    [h, m]: [number, number],
    min: number,
    title: string,
    color: EventColor,
    kind: EventKind,
    extra: Partial<CalendarEvent> = {},
  ) => {
    const st = at(day, h, m);
    const e = new Date(+st + min * 60000);
    if (e <= now || !free(st, e)) return;
    events.push({
      id: uid(),
      title,
      start: iso(st),
      end: iso(e),
      allDay: false,
      kind,
      color,
      protected: false,
      focusMode: false,
      ...extra,
    });
  };

  // the panel itself: Sunday 20 Dec, about 25 guests (time is a placeholder, edit it when fixed)
  block(panelDay, [16, 0], 180, "Lumid AI panel discussion · ~25 guests", "blue", "meeting", {
    goalId: panel.id,
    protected: true,
    note: "Lumid AI panel with about 25 attendees. Time is a placeholder: set the real start and venue.",
  });
  // prep sessions, booked first so the weekly rhythm works around them
  const prep: [number, [number, number], number, string][] = [
    [6, [14, 0], 90, "Panel prep · venue, panelists, invites"],
    [4, [14, 0], 90, "Panel prep · poster and RSVPs"],
    [2, [14, 0], 90, "Panel prep · run of show and questions"],
    [1, [14, 0], 90, "Panel prep · slides, AV and signage check"],
  ];
  for (const [n, t, min, title] of prep)
    block(daysBefore(n), t, min, title, "blue", "task_block", { goalId: panel.id });

  const deepWork: Record<number, [string, Goal, EventColor]> = {
    1: ["Deep work · Lumid Evo", evo, "violet"],
    2: ["Study · Final-year project", fyp, "green"],
    3: ["Deep work · Lumid Evo", evo, "violet"],
    4: ["Study · Final-year project", fyp, "green"],
    5: ["Deep work · Lumid Evo", evo, "violet"],
    6: ["Study · Final-year project", fyp, "green"],
  };
  for (let i = 0; i < 14; i++) {
    const day = addDays(today, i);
    const dow = day.getDay();
    const isPanel = startOfDay(day).getTime() === startOfDay(panelDay).getTime();
    if (dow === 0) {
      if (!isPanel)
        events.push({
          id: uid(),
          title: "Rest & family",
          start: iso(day),
          end: iso(day),
          allDay: true,
          kind: "personal",
          color: "orange",
          protected: true,
          focusMode: false,
        });
    } else {
      if (dow === 1) block(day, [8, 30], 30, "Plan the week", "gray", "personal");
      const [title, g, color] = deepWork[dow];
      block(day, [9, 0], 120, title, color, "focus", {
        goalId: g.id,
        protected: true,
        focusMode: true,
      });
      if (dow <= 5)
        block(day, [11, 30], 90, "Studio client work", "violet", "task_block", {
          goalId: studio.id,
        });
      if (dow === 1 || dow === 3 || dow === 5)
        block(day, [17, 0], 60, "Create & post", "red", "task_block", { goalId: posts.id });
    }
    // your own time, every night (it ends after midnight)
    block(day, [23, 0], 90, "Free time", "orange", "personal");
  }

  const notes: Note[] = [
    {
      id: uid(),
      type: "text",
      title: "Season 1 plan",
      titleByCoach: false,
      tags: ["plan"],
      status: "ready",
      createdAt: iso(now),
      summary: [
        "12 weeks, five goals: host the Lumid AI panel (20 Dec, ~25 guests), launch Lumid Evo v1, grow studio retainers, finish the final-year project, post 3×/week.",
        "Weekly rhythm: deep work or study 9–11 AM, studio client work 11:30–1 PM, create & post Mon/Wed/Fri 5 PM, free time 11 PM–12:30 AM, Sundays off.",
        "Every Sunday: weekly review with Coach. Keep only what fits; move the rest on purpose.",
      ],
      body:
        "Goals\n- Host the Lumid AI panel discussion, 20 Dec, about 25 guests\n- Launch Lumid Evo v1 (LUMID AI)\n- Grow LUMID Studio retainers\n- Finish the final-year project\n- Post 3 times a week\n\n" +
        "Weekly rhythm\n- Mon 8:30 plan the week\n- 9–11 deep work (Evo Mon/Wed/Fri, project Tue/Thu/Sat)\n- 11:30 AM–1 PM studio client work (Mon–Fri)\n- 5 PM create & post (Mon/Wed/Fri)\n- 11 PM–12:30 AM free time, every night\n- Sunday: rest & family, weekly review in the evening\n\n" +
        "Rules\n- When stuck, do a 10-minute first step.\n- One new idea goes to the Inbox, not into today.",
    },
  ];

  const ch = (network: Channel["network"], handle?: RegExp) =>
    ctx.channels.find((c) => c.network === network && (!handle || handle.test(c.handle)))?.id;
  const idea = (
    channelId: string | undefined,
    title: string,
    format: ContentPost["format"],
  ): ContentPost[] =>
    channelId ? [{ id: uid(), channelId, title, body: "", state: "idea", format }] : [];
  const postsOut = [
    ...idea(ch("linkedin"), "Announcing the Lumid AI panel · 20 Dec", "text"),
    ...idea(ch("instagram", /ai/), "Panel countdown: who is speaking", "carousel"),
    ...idea(ch("linkedin"), "How I split time between two startups and college", "text"),
    ...idea(ch("x"), "Building Liva in public: week 1", "thread"),
    ...idea(ch("instagram", /studio/), "Behind the scenes of a client reel", "video"),
    ...idea(
      ch("instagram", /ai/),
      "What psychologists taught us about procrastination",
      "carousel",
    ),
  ];

  return { season, goals, milestones, tasks, events, notes, posts: postsOut };
}
