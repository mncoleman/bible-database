import Bible from "@/lib/bible/bible";
import { CHAPTERS, MAX_PLAN_DAYS, buildPlan, chapterRange, countsFrom, dateOf, fromIso, readChapters, toIso, type PlanConfig, type PlanDay } from "./plan";
import { readingStatus } from "./status";

type Entry = { date: string; start_verse_id: number; end_verse_id: number };

export type Pace = {
  start: string | null;
  end: string;
  /** Counting today. */
  daysLeft: number;
  neededPerDay: number;
  /** Below zero is ahead, zero is on track. */
  behind: number;
  unit: "day" | "verse";
};

const versesIn = (x: number) => Bible.getChapterVerseCount(CHAPTERS[x].b + 1, CHAPTERS[x].c);

/** Everything a day asks for, with a chapter counted once. */
export const dayVerses = (d: PlanDay) => [...new Set([...d.ch, ...d.extra])].reduce((n, x) => n + versesIn(x), 0);

/** How someone is doing against their finish date: by the days of their saved
 *  plan if they have one, otherwise by verses against the whole Bible. */
export function paceFor(o: {
  plan: PlanConfig | null;
  /** From the start date on. */
  entries: readonly Entry[];
  start: string | null;
  end: string | null;
  dailyGoal: number;
  today: string;
}): Pace | null {
  const today = fromIso(o.today)!;
  if (o.plan) {
    if (today < Math.min(o.plan.start, o.plan.early ?? o.plan.start) || today > o.plan.end) return null;
    const plan = buildPlan(o.plan);
    const status = readingStatus(o.plan, o.entries, null, today);
    if (status.state === "finished") return null;
    const read = readChapters(o.plan, o.entries);
    const left = plan.all.filter((x) => !read.has(x)).reduce((n, x) => n + versesIn(x), 0);
    const days = plan.days.filter((d) => d.d >= today && d.ch.length).length;
    return {
      start: toIso(o.plan.start),
      end: toIso(o.plan.end),
      daysLeft: o.plan.end - today + 1,
      neededPerDay: Math.ceil(left / Math.max(1, days)),
      behind: status.state === "behind" ? status.days : -status.days,
      unit: "day",
    };
  }

  const end = fromIso(o.end);
  const start = fromIso(o.start);
  if (end === null || today > end || (start !== null && today < start)) return null;
  const read = Bible.countUniqueRangeVerses(
    o.entries.map((e) => ({ startVerseId: e.start_verse_id, endVerseId: e.end_verse_id }))
  );
  const left = Bible.getTotalVerseCount() - read;
  if (left <= 0) return null;
  const daysLeft = end - today + 1;
  const behind = left - o.dailyGoal * daysLeft;
  return {
    start: o.start,
    end: o.end!,
    daysLeft,
    neededPerDay: Math.ceil(left / daysLeft),
    // Having done today's reading, or being a little over because the goal is
    // rounded up (at most a verse a day), is on track rather than ahead.
    behind: behind > 0 || behind < -(1.5 * o.dailyGoal + daysLeft) ? behind : 0,
    unit: "verse",
  };
}

/** Chapters to read to be on track, as "book-chapter" with the part still
 *  needed (0 to 1). */
export function catchUpChapters(plan: PlanConfig, entries: readonly Entry[], today: string): Map<string, number> {
  const now = fromIso(today)!;
  const out = new Map<string, number>();
  if (now > plan.end) return out;
  const read = readChapters(plan, entries);
  for (const d of buildPlan(plan).days) {
    if (d.d >= now) break;
    for (const x of d.ch) {
      if (read.has(x)) continue;
      const { book, chapter } = Bible.parseVerseId(chapterRange(x).start);
      out.set(`${book}-${chapter}`, 1);
    }
  }
  return out;
}

/** The dates and daily goal that go with a plan. Worked out from the plan as it
 *  was set up: one that's been rearranged only holds the days still to come. */
export function planGoals(config: PlanConfig) {
  const plan = buildPlan({ ...config, rb: null });
  const verses = plan.all.reduce((n, x) => n + versesIn(x), 0);
  return {
    daily_verse_count_goal: Math.ceil(verses / Math.max(1, plan.days.length)),
    look_back_date: toIso(countsFrom(config)),
    goal_end_date: toIso(config.end),
  };
}

const readingDays = (c: PlanConfig, from: number, to: number) => {
  let n = 0;
  for (let d = from; d <= to; d++) if (c.days.includes(dateOf(d).w)) n++;
  return n;
};
const versesInPlan = (c: PlanConfig) =>
  CHAPTERS.reduce((n, ch, x) => n + (c.books.includes(ch.b) ? versesIn(x) : 0), 0);

/** Verses on an average reading day, the same number planGoals gives. */
export const versesADay = (c: PlanConfig) => Math.ceil(versesInPlan(c) / Math.max(1, readingDays(c, c.start, c.end)));

/** The day a plan ends when this many verses are read on each reading day, or
 *  null when that's longer than a plan can be. */
export function finishAt(c: PlanConfig, verses: number): number | null {
  let left = Math.ceil(versesInPlan(c) / verses);
  for (let d = c.start; d < c.start + MAX_PLAN_DAYS; d++) {
    if (c.days.includes(dateOf(d).w) && --left <= 0) return d;
  }
  return null;
}
