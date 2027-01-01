import {
  buildPlan,
  CHAPTERS,
  countsFrom,
  cycleByKey,
  freshConfig,
  inGroupPlan,
  readChapters,
  planTitle,
  storedConfig,
  toIso,
  type BuiltPlan,
  type PlanConfig,
} from "./plan";
import Bible from "@/lib/bible/bible";

export type PlanState = "not-started" | "on-track" | "ahead" | "behind" | "finished" | "ended";

export type ReadingStatus = {
  plan: string | null;
  /** Which of the group's plans they're in, e.g. "yr-2027-1". */
  groupPlan: string | null;
  percent: number;
  /** Null for someone without a saved plan. */
  state: PlanState | null;
  /** How many reading days ahead or behind. */
  days: number;
  /** First day of the plan, when it hasn't started. */
  starts: string | null;
  lastRead: string | null;
};

type Entry = { date: string; start_verse_id: number; end_verse_id: number };

// Building a schedule is the slow part, and it only changes with the config.
const built = new Map<string, BuiltPlan>();
function planFor(config: PlanConfig): BuiltPlan {
  const key = JSON.stringify(config);
  let plan = built.get(key);
  if (!plan) {
    plan = buildPlan(config);
    if (built.size >= 200) built.delete(built.keys().next().value!);
    built.set(key, plan);
  }
  return plan;
}

/** Where someone stands. Goes by how much of the plan they've read, not which
 *  days they've finished, so reading out of order never counts as behind. */
export function readingStatus(
  rawConfig: unknown,
  entries: readonly Entry[],
  lookBack: string | null,
  today: number
): ReadingStatus {
  const now = toIso(today);
  const lastRead = entries.reduce<string | null>(
    (m, e) => (e.date <= now && (!m || e.date > m) ? e.date : m),
    null
  );
  const config = storedConfig(rawConfig);
  if (!config) {
    const ranges = entries
      .filter((e) => !lookBack || e.date >= lookBack)
      .map((e) => ({ startVerseId: e.start_verse_id, endVerseId: e.end_verse_id }));
    const percent = (Bible.countUniqueRangeVerses(ranges) / Bible.getTotalVerseCount()) * 100;
    return { plan: null, groupPlan: null, percent: floor(percent), state: null, days: 0, starts: null, lastRead };
  }

  const plan = planFor(config);
  const read = readChapters(config, entries);
  const done = plan.all.filter((x) => read.has(x)).length;
  const status = (state: PlanState, days = 0): ReadingStatus => ({
    plan: planTitle(config),
    groupPlan: inGroupPlan(config) ? config.k : null,
    percent: plan.all.length ? floor((done / plan.all.length) * 100) : 0,
    state,
    days,
    starts: state === "not-started" ? toIso(config.start) : null,
    lastRead,
  });

  if (done >= plan.all.length) return status("finished");
  const { behind, ahead, over } = standingOf(config, read, today);
  // Before their own start they can't be behind, but someone already keeping up
  // with the group gets credit for it.
  if (today < config.start && (behind || !read.size || today < countsFrom(config))) return status("not-started");
  if (over) return status("ended");
  if (behind) return status("behind", behind);
  return ahead ? status("ahead", ahead) : status("on-track");
}

/** Reading days ahead or behind. In the group's plan only the minimum matters,
 *  so someone is behind only if they're behind both the schedule they made and
 *  the group's own pace. */
export function standingOf(config: PlanConfig, read: ReadonlySet<number>, today: number) {
  const plans = inGroupPlan(config) ? [config, freshConfig(cycleByKey(config.k)!)] : [config];
  const running = plans.filter((c) => today >= Math.min(c.start, c.early ?? c.start) && today <= c.end).map((c) => compare(planFor(c), read, today));
  return {
    over: plans.every((c) => today > c.end),
    behind: running.length ? Math.min(...running.map((r) => r.behind)) : 0,
    ahead: Math.max(0, ...running.map((r) => r.ahead)),
  };
}

// Compared in words, because that's what each day is balanced by: days have
// very different numbers of chapters. A quarter of a day either way is close
// enough.
function compare(plan: BuiltPlan, read: ReadonlySet<number>, today: number) {
  const words = (list: number[]) => list.reduce((n, x) => n + CHAPTERS[x].w, 0);
  const scheduled = plan.days.filter((d) => d.ch.length).map((d) => ({ d: d.d, words: words(d.ch) }));
  const total = scheduled.reduce((n, d) => n + d.words, 0);
  const have = words(plan.all.filter((x) => read.has(x))) + total / Math.max(1, scheduled.length) / 4;
  let due = words(plan.all) - total;
  let behind = 0;
  let ahead = 0;
  for (const d of scheduled) {
    due += d.words;
    if (d.d < today && due > have) behind++;
    if (d.d > today && due <= have) ahead++;
  }
  return { behind, ahead };
}

const floor = (n: number) => Math.floor(n * 10) / 10;

/** The calendar day it is in a time zone, as a day number. */
export function todayIn(timezone: string | null, at = new Date()): number {
  let parts: string;
  try {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone ?? "America/Denver" }).format(at);
  } catch {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver" }).format(at);
  }
  return Math.round(Date.parse(`${parts}T00:00:00Z`) / 864e5);
}
