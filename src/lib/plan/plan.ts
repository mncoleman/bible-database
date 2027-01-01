import Bible from "@/lib/bible/bible";
import { BOOK_WORDS } from "./book-words";
import { CHRONOLOGICAL } from "./chronological";

// The reading plan engine. Dates are whole-day numbers (days since 1970-01-01
// UTC), so time zones and daylight saving never shift a day.

/** How the books are laid out. None of these change what counts as done. */
export const ORDERS = {
  bible: "Straight through the Bible",
  chrono: "Chronological order",
  nt: "New Testament first",
  both: "Old and New each day",
  three: "Old, New and Psalms/Proverbs",
  hebrew: "Hebrew Bible order",
} as const;
export type Order = keyof typeof ORDERS;

export type PlanConfig = {
  /** Challenge cycle this plan started from, e.g. "90-2027-1". */
  k: string;
  start: number;
  end: number;
  /** Book indexes, 0 = Genesis. */
  books: number[];
  order: Order;
  /** Weekdays read on, 0 = Sunday. */
  days: number[];
  psalm: boolean;
  proverb: boolean;
  /** Set after catching up: reschedule from this day, leaving out these
   *  chapters (inclusive index ranges, to keep the saved row tiny). */
  rb: { from: number; base: [number, number][] } | null;
  /** Reading from this day counts, when it began before the plan's own dates.
   *  Only the server sets it (savePlan), so parseConfig() leaves it out. */
  early?: number;
};

export type PlanDay = {
  d: number;
  /** Chapter indexes, 0 = Genesis 1. */
  ch: number[];
  /** Daily psalm / proverb, on top of the plan. */
  extra: number[];
  words: number;
};

export type Chapter = { b: number; c: number; w: number };

export const WORDS_PER_MINUTE = 220;
export const MAX_PLAN_DAYS = 1096;

/* ---------- chapters ---------- */

export const CHAPTERS: Chapter[] = [];
export const BOOK_START: number[] = [];
BOOK_WORDS.forEach(([, words], b) => {
  BOOK_START.push(CHAPTERS.length);
  words.forEach((w, i) => CHAPTERS.push({ b, c: i + 1, w }));
});

const range = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, i) => from + i);
export const OLD_TESTAMENT = range(0, 39);
export const NEW_TESTAMENT = range(39, 66);
export const ALL_BOOKS = range(0, 66);
export const GOSPELS = [39, 40, 41, 42];
const PSALMS = 18;
const PROVERBS = 19;

const HEBREW_ORDER =
  "Gen Exod Lev Num Deut Josh Judg 1Sam 2Sam 1Kgs 2Kgs Isa Jer Ezek Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Ps Prov Job Song Ruth Lam Eccl Esth Dan Ezra Neh 1Chr 2Chr"
    .split(" ")
    .map(bookIndex);

function bookIndex(osis: string) {
  return BOOK_WORDS.findIndex(([id]) => id === osis);
}

/** Chapter indexes, worked out the first time someone uses this order. */
let chronological: number[] | null = null;
export const chronologicalOrder = () =>
  (chronological ??= CHRONOLOGICAL.split(";").flatMap((part) => {
    const [book, ...chapters] = part.trim().split(" ");
    return chapters.flatMap((t) => {
      const [a, z = a] = t.split("-").map(Number);
      return range(a, z + 1).map((c) => BOOK_START[bookIndex(book)] + c - 1);
    });
  }));

export const bookName = (b: number) => Bible.getBookName(b + 1);

export function chapterRange(x: number) {
  const { b, c } = CHAPTERS[x];
  return {
    start: Bible.makeVerseId(b + 1, c, 1),
    end: Bible.makeVerseId(b + 1, c, Bible.getChapterVerseCount(b + 1, c)),
  };
}

/** The chapter in this site's own reader. */
export const chapterPath = (x: number) =>
  `/read/${BOOK_WORDS[CHAPTERS[x].b][0]}/${CHAPTERS[x].c}`;

/* ---------- dates ---------- */

export const dayNumber = (y: number, m: number, d: number) =>
  Math.round(Date.UTC(y, m, d) / 864e5);

export const dateOf = (n: number) => {
  const t = new Date(n * 864e5);
  return {
    y: t.getUTCFullYear(),
    m: t.getUTCMonth(),
    d: t.getUTCDate(),
    w: t.getUTCDay(),
  };
};

/** Today in the viewer's own time zone. */
export const localToday = () => {
  const t = new Date();
  return dayNumber(t.getFullYear(), t.getMonth(), t.getDate());
};

export const toIso = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);

export function fromIso(s: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s ?? "");
  if (!m) return null;
  const n = dayNumber(+m[1], +m[2] - 1, +m[3]);
  return toIso(n) === s ? n : null;
}

export const MONTHS =
  "January February March April May June July August September October November December".split(" ");
export const WEEKDAYS =
  "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ");

export const shortDate = (n: number, year = false) => {
  const d = dateOf(n);
  return `${MONTHS[d.m].slice(0, 3)} ${d.d}${year ? `, ${d.y}` : ""}`;
};

export const count = (n: number, word: string) =>
  `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

/* ---------- challenge schedule ---------- */

/** A row of challenge_plans. */
export type PlanRow = { id: string; name: string; months: number; active: boolean };
export type ChallengePlan = PlanRow & { starts: number[] };

/** Lengths that fill a year exactly, so every day belongs to a cycle. */
export const PLAN_LENGTHS = [1, 2, 3, 4, 6, 12];

const withStarts = (p: PlanRow): ChallengePlan => ({
  ...p,
  starts: Array.from({ length: 12 / p.months }, (_, i) => 1 + i * p.months),
});

// The plans live in the database (Settings, Plans). These are what the app
// starts with, and what it shows if they can't be read. PlansProvider sets them
// in the browser and loadPlans() on the server, before anything reads them.
let allPlans: ChallengePlan[] = [
  { id: "60", name: "60 Day", months: 2, active: true },
  { id: "90", name: "90 Day", months: 3, active: true },
  { id: "120", name: "120 Day", months: 4, active: true },
  { id: "bi", name: "Biannual", months: 6, active: true },
  { id: "yr", name: "Annual", months: 12, active: true },
].map(withStarts);

/** The plans the group is running now. */
export let CHALLENGE_PLANS: ChallengePlan[] = allPlans;

export function setChallengePlans(rows: PlanRow[]) {
  if (!rows.some((p) => p.active)) return;
  allPlans = rows.map(withStarts);
  CHALLENGE_PLANS = allPlans.filter((p) => p.active);
}

export type Cycle = {
  plan: ChallengePlan;
  year: number;
  i: number;
  key: string;
  start: number;
  end: number;
};

export function cycle(plan: ChallengePlan, year: number, i: number): Cycle {
  return {
    plan,
    year,
    i,
    key: `${plan.id}-${year}-${i + 1}`,
    start: dayNumber(year, plan.starts[i] - 1, 1),
    end: dayNumber(year, plan.starts[i] - 1 + plan.months, 0),
  };
}

export function cycleByKey(key: string | null | undefined): Cycle | null {
  const m = /^([a-z0-9]{1,12})-(20\d\d)-(\d{1,2})$/.exec(key ?? "");
  // A plan that was turned off still works for whoever is on it.
  const plan = m && allPlans.find((p) => p.id === m[1]);
  if (!plan) return null;
  const i = +m[3] - 1;
  return plan.starts[i] ? cycle(plan, +m[2], i) : null;
}

export function currentCycle(plan: ChallengePlan, today: number): Cycle {
  const { y } = dateOf(today);
  return plan.starts
    .map((_, i) => cycle(plan, y, i))
    .find((c) => today >= c.start && today <= c.end)!;
}

export const nextCycle = (c: Cycle): Cycle =>
  c.plan.starts[c.i + 1]
    ? cycle(c.plan, c.year, c.i + 1)
    : cycle(c.plan, c.year + 1, 0);

/* ---------- config ---------- */

export const freshConfig = (c: Cycle): PlanConfig => ({
  k: c.key,
  start: c.start,
  end: c.end,
  books: [...ALL_BOOKS],
  order: "bible",
  days: [0, 1, 2, 3, 4, 5, 6],
  psalm: false,
  proverb: false,
  rb: null,
});

/** The one going on now, or the next one when it's nearly over. */
export function cycleToJoin(plan: ChallengePlan, today: number): Cycle {
  const c = currentCycle(plan, today);
  return c.end - today < 14 ? nextCycle(c) : c;
}

export const defaultConfig = (today: number): PlanConfig =>
  freshConfig(cycleToJoin(CHALLENGE_PLANS.find((p) => p.id === "90") ?? CHALLENGE_PLANS[0], today));

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const isCustomized = (c: PlanConfig) =>
  !same({ ...c, rb: null, early: undefined }, freshConfig(cycleByKey(c.k)!));

/** The same choices, whenever reading began. */
export const samePlan = (a: PlanConfig | null | undefined, b: PlanConfig | null | undefined) =>
  same(a && { ...a, early: undefined }, b && { ...b, early: undefined });

/** Whether this is still the group's plan. The goal is the whole Bible within
 *  the group's dates; the order, the days and finishing early are up to each
 *  person. */
export function inGroupPlan(c: PlanConfig): boolean {
  const g = cycleByKey(c.k)!;
  return c.books.length === ALL_BOOKS.length && c.start >= g.start && c.end <= g.end;
}

/** When the plan itself begins. Joining the group's plan late still counts what
 *  was read since the group began. */
export const officialStart = (c: PlanConfig) => (inGroupPlan(c) ? cycleByKey(c.k)!.start : c.start);

/** Reading counts from here: the plan's start, or sooner for an early one. */
export const countsFrom = (c: PlanConfig) => Math.min(officialStart(c), c.early ?? Infinity);

/** A plan that hasn't begun can be read from today on. */
export const openEarly = (c: PlanConfig, today: number): PlanConfig =>
  today < countsFrom(c) ? { ...c, early: today } : c;

/** What `next` should be saved as, taking over from `was`. */
export function keepEarly(next: PlanConfig, was: PlanConfig | null, today: number): PlanConfig {
  const plain = { ...next, early: undefined };
  // Changing a plan, or swapping one that hadn't begun, keeps what was read.
  const keeps = !!was && (planId(was) === planId(next) || today < officialStart(was));
  const early = keeps ? was.early : undefined;
  return early !== undefined && early < officialStart(plain) ? { ...plain, early } : openEarly(plain, today);
}

const BOOK_SET_NAMES: [string, number[]][] = [
  ["whole Bible", ALL_BOOKS],
  ["Old Testament", OLD_TESTAMENT],
  ["New Testament", NEW_TESTAMENT],
  ["Gospels", GOSPELS],
];

export function planTitle(c: PlanConfig) {
  if (inGroupPlan(c)) return `${cycleByKey(c.k)!.plan.name} plan`;
  const set = BOOK_SET_NAMES.find(([, b]) => same(b, c.books));
  return `Own plan (${set ? set[0] : count(c.books.length, "book")})`;
}

/** How someone reads it: "Chronological order, 6 days a week". */
export const readingStyle = (c: PlanConfig) =>
  [
    ORDERS[c.order],
    c.days.length < 7 && `${count(c.days.length, "day")} a week`,
    c.psalm && "a psalm each day",
    c.proverb && "a proverb each day",
  ]
    .filter(Boolean)
    .join(", ");

/** Checks untrusted input (request bodies, storage) and returns a clean
 *  config with nothing extra in it, or null. */
export function parseConfig(v: unknown): PlanConfig | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const int = (x: unknown): x is number => Number.isInteger(x);
  const intSet = (x: unknown, max: number) => {
    if (!Array.isArray(x) || !x.length || x.length > max + 1) return null;
    if (!x.every((n) => int(n) && n >= 0 && n <= max)) return null;
    return [...new Set(x as number[])].sort((a, b) => a - b);
  };
  if (typeof o.k !== "string" || !cycleByKey(o.k)) return null;
  if (!int(o.start) || !int(o.end)) return null;
  if (o.start < dayNumber(2020, 0, 1) || o.end > dayNumber(2100, 0, 1)) return null;
  if (o.end < o.start || o.end - o.start >= MAX_PLAN_DAYS) return null;
  const books = intSet(o.books, 65);
  const days = intSet(o.days, 6);
  if (!books || !days) return null;
  if (typeof o.order !== "string" || !Object.hasOwn(ORDERS, o.order)) return null;
  let rb: PlanConfig["rb"] = null;
  if (o.rb) {
    const r = o.rb as { from?: unknown; base?: unknown };
    if (!int(r.from) || !Array.isArray(r.base) || r.base.length > 600) return null;
    for (const e of r.base) {
      if (!Array.isArray(e) || e.length !== 2 || !int(e[0]) || !int(e[1])) return null;
      if (e[0] < 0 || e[1] < e[0] || e[1] >= CHAPTERS.length) return null;
    }
    rb = { from: r.from, base: r.base.map((e) => [e[0], e[1]]) };
  }
  return {
    k: o.k,
    start: o.start,
    end: o.end,
    books,
    order: o.order as Order,
    days,
    psalm: o.psalm === true,
    proverb: o.proverb === true,
    rb,
  };
}

/** A plan from reading_plans.config, with the day it was begun early. */
export function storedConfig(v: unknown): PlanConfig | null {
  const c = parseConfig(v);
  const early = (v as { early?: unknown } | null)?.early;
  return c && Number.isInteger(early) && (early as number) < officialStart(c) ? { ...c, early: early as number } : c;
}

export function toRanges(list: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const x of [...list].sort((a, b) => a - b)) {
    const last = out[out.length - 1];
    if (last && last[1] === x - 1) last[1] = x;
    else out.push([x, x]);
  }
  return out;
}

const fromRanges = (r: [number, number][]) =>
  r.flatMap(([a, z]) => range(a, z + 1));

/* ---------- building ---------- */

/** Splits a run of chapters into k days, keeping the days as even as possible
 *  by word count (dynamic programming over squared day lengths). */
export function split(ch: number[], k: number): number[][] {
  const n = ch.length;
  if (k >= n) {
    const r: number[][] = Array.from({ length: k }, () => []);
    ch.forEach((c, j) => r[Math.floor((j * k) / n)].push(c));
    return r;
  }
  const sum = new Float64Array(n + 1);
  ch.forEach((c, i) => (sum[i + 1] = sum[i] + CHAPTERS[c].w));
  const cap = (sum[n] / k) * 2.5;
  let prev = new Float64Array(n + 1).fill(Infinity);
  prev[0] = 0;
  const back: Int16Array[] = [];
  for (let i = 1; i <= k; i++) {
    const cur = new Float64Array(n + 1).fill(Infinity);
    const b = new Int16Array(n + 1);
    for (let j = i; j <= n - (k - i); j++) {
      for (let t = j - 1; t >= i - 1; t--) {
        const w = sum[j] - sum[t];
        if (w > cap && t < j - 1) break;
        const v = prev[t] + w * w;
        if (v < cur[j]) {
          cur[j] = v;
          b[j] = t;
        }
      }
    }
    back.push(b);
    prev = cur;
  }
  const r: number[][] = [];
  for (let i = k, j = n; i > 0; i--) {
    const t = back[i - 1][j];
    r.unshift(ch.slice(t, j));
    j = t;
  }
  return r;
}

export type BuiltPlan = { days: PlanDay[]; all: number[] };

export function buildPlan(c: PlanConfig): BuiltPlan {
  const chosen = new Set(c.books);
  const books =
    c.order === "hebrew"
      ? [...HEBREW_ORDER, ...NEW_TESTAMENT].filter((b) => chosen.has(b))
      : c.order === "nt"
        ? [...c.books.filter((b) => b >= 39), ...c.books.filter((b) => b < 39)]
        : c.books;
  const chaptersOf = (list: number[]) =>
    list.flatMap((b) => BOOK_WORDS[b][1].map((_, i) => BOOK_START[b] + i));
  const all =
    c.order === "chrono" ? chronologicalOrder().filter((x) => chosen.has(CHAPTERS[x].b)) : chaptersOf(books);
  const base = new Set(c.rb ? fromRanges(c.rb.base) : []);

  const dates: [day: number, index: number][] = [];
  let index = 0;
  for (let d = c.start; d <= c.end; d++) {
    if (!c.days.includes(dateOf(d).w)) continue;
    if (!c.rb || d >= c.rb.from) dates.push([d, index]);
    index++;
  }

  const left = (list: number[]) => chaptersOf(list).filter((x) => !base.has(x));
  const wisdom = (b: number) => b === PSALMS || b === PROVERBS;
  const tracks =
    c.order === "both"
      ? [left(books.filter((b) => b < 39)), left(books.filter((b) => b >= 39))]
      : c.order === "three"
        ? [
            left(books.filter((b) => b < 39 && !wisdom(b))),
            left(books.filter((b) => b >= 39)),
            left(books.filter(wisdom)),
          ]
        : [all.filter((x) => !base.has(x))];
  const parts = dates.length ? tracks.map((t) => split(t, dates.length)) : [];

  const days = dates.map(([d, n], i) => {
    const ch = parts.flatMap((p) => p[i]);
    const extra: number[] = [];
    if (c.psalm) extra.push(BOOK_START[PSALMS] + (n % 150));
    if (c.proverb) extra.push(BOOK_START[PROVERBS] + dateOf(d).d - 1);
    return {
      d,
      ch,
      extra,
      words: [...ch, ...extra].reduce((s, x) => s + CHAPTERS[x].w, 0),
    };
  });
  return { days, all };
}

/** Reschedules everything unread over the days that are left. */
export function rebalance(
  c: PlanConfig,
  read: ReadonlySet<number>,
  today: number
): PlanConfig | null {
  const plan = buildPlan(c);
  const now = plan.days.find((d) => d.d === today);
  let from = now && isDayRead(now, read) ? today + 1 : today;
  if (from > c.end) from = today;
  const next: PlanConfig = {
    ...c,
    rb: { from, base: toRanges(plan.all.filter((x) => read.has(x))) },
  };
  return buildPlan(next).days.length ? next : null;
}

export const isDayRead = (d: PlanDay, read: ReadonlySet<number>) =>
  d.ch.length > 0 && d.ch.every((x) => read.has(x));

/* ---------- text ---------- */

export type Run = { a: number; z: number };

export function toRuns(list: number[]): Run[] {
  const r: Run[] = [];
  for (const x of list) {
    const e = r[r.length - 1];
    if (e && e.z === x - 1 && CHAPTERS[x].b === CHAPTERS[e.a].b) e.z = x;
    else r.push({ a: x, z: x });
  }
  return r;
}

export function runText({ a, z }: Run): string {
  const { b, c } = CHAPTERS[a];
  if (BOOK_WORDS[b][1].length === 1) return bookName(b);
  const name = b === PSALMS && a === z ? "Psalm" : bookName(b);
  return `${name} ${c}${z > a ? `–${CHAPTERS[z].c}` : ""}`;
}

export const dayRuns = (d: PlanDay): Run[] => [
  ...toRuns(d.ch),
  ...d.extra.map((x) => ({ a: x, z: x })),
];

export const dayText = (d: PlanDay) => dayRuns(d).map(runText).join(", ");

/** Each stretch of a day's reading, short enough for a calendar square: book
 *  "1 Chr", chapters "1–3" (empty for a book with one chapter). */
export const dayShort = (d: PlanDay) =>
  dayRuns(d).map(({ a, z }) => {
    const { b, c } = CHAPTERS[a];
    const [id, words] = BOOK_WORDS[b];
    return {
      book: id.replace(/^(\d)/, "$1 "),
      chapters: words.length === 1 ? "" : `${c}${z > a ? `–${CHAPTERS[z].c}` : ""}`,
    };
  });

export function minutesText(words: number): string {
  const m = Math.round(words / WORDS_PER_MINUTE);
  if (m < 1) return "";
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;
}

/* ---------- tracker sync ---------- */

/** Chapters fully covered by log entries dated on or after `since`. */
export function chaptersRead(
  entries: readonly { date: string; start_verse_id: number; end_verse_id: number }[],
  since: number
): Set<number> {
  const from = toIso(since);
  const read = new Set<number>();
  const partial = new Map<number, [number, number][]>();
  for (const e of entries) {
    if (e.date < from) continue;
    const s = Bible.parseVerseId(e.start_verse_id);
    const t = Bible.parseVerseId(e.end_verse_id);
    if (s.book !== t.book || !BOOK_WORDS[s.book - 1]) continue;
    for (let c = Math.max(1, s.chapter); c <= t.chapter; c++) {
      const x = BOOK_START[s.book - 1] + c - 1;
      if (!CHAPTERS[x] || CHAPTERS[x].b !== s.book - 1) break;
      const last = Bible.getChapterVerseCount(s.book, c);
      const a = c === s.chapter ? s.verse : 1;
      const z = c === t.chapter ? t.verse : last;
      if (a <= 1 && z >= last) read.add(x);
      else {
        // Added in place: copying the list each time gets very slow for someone
        // with thousands of short entries in one chapter.
        const spans = partial.get(x);
        if (spans) spans.push([a, z]);
        else partial.set(x, [[a, z]]);
      }
    }
  }
  for (const [x, spans] of partial) {
    if (read.has(x)) continue;
    let next = 1;
    for (const [a, z] of spans.sort((p, q) => p[0] - q[0])) {
      if (a > next) break;
      next = Math.max(next, z + 1);
    }
    const { b, c } = CHAPTERS[x];
    if (next > Bible.getChapterVerseCount(b + 1, c)) read.add(x);
  }
  return read;
}

/** Chapters read since the plan (or the group's plan) started, or set aside as read when catching up. */
export function readChapters(plan: PlanConfig, entries: Parameters<typeof chaptersRead>[0]): Set<number> {
  const read = chaptersRead(entries, countsFrom(plan));
  for (const [a, z] of plan.rb?.base ?? []) for (let x = a; x <= z && x < CHAPTERS.length; x++) read.add(x);
  return read;
}

/** Tells one saved plan from another, whatever its options. */
export const planId = (c: PlanConfig | null | undefined) => (c ? `${c.k}|${c.start}` : null);

/** One log entry per unbroken stretch of chapters, so rows stay few. */
export const entriesFor = (chapters: number[], date: string) =>
  toRuns([...new Set(chapters)].sort((a, b) => a - b)).map((r) => ({
    date,
    start_verse_id: chapterRange(r.a).start,
    end_verse_id: chapterRange(r.z).end,
  }));

/* ---------- sharing ---------- */

export function toHash(c: PlanConfig): string {
  const q = new URLSearchParams({ plan: c.k });
  const f = freshConfig(cycleByKey(c.k)!);
  if (c.start !== f.start || c.end !== f.end) {
    q.set("start", toIso(c.start));
    q.set("end", toIso(c.end));
  }
  if (!same(c.books, ALL_BOOKS)) {
    q.set(
      "books",
      toRanges(c.books)
        .map(([a, z]) => BOOK_WORDS[a][0] + (z > a ? `-${BOOK_WORDS[z][0]}` : ""))
        .join(".")
    );
  }
  if (c.order !== "bible") q.set("order", c.order);
  if (c.days.length < 7) q.set("days", c.days.join(""));
  if (c.psalm) q.set("psalm", "1");
  if (c.proverb) q.set("proverb", "1");
  return q.toString();
}

export function fromHash(hash: string): PlanConfig | null {
  const h = new URLSearchParams(hash.replace(/^#/, ""));
  const cyc = cycleByKey(h.get("plan"));
  if (!cyc) return null;
  const c = freshConfig(cyc);
  const a = fromIso(h.get("start"));
  const z = fromIso(h.get("end"));
  if (a !== null && z !== null) {
    c.start = a;
    c.end = z;
  }
  const books = (h.get("books") ?? "").split(".").flatMap((t) => {
    const [x, y] = t.split("-").map(bookIndex);
    return x < 0 || (y !== undefined && y < 0) ? [] : range(x, (y ?? x) + 1);
  });
  if (books.length) c.books = books;
  const order = h.get("order");
  if (order && Object.hasOwn(ORDERS, order)) c.order = order as Order;
  const days = (h.get("days") ?? "").replace(/[^0-6]/g, "");
  if (days) c.days = [...new Set(days)].map(Number);
  c.psalm = h.get("psalm") === "1";
  c.proverb = h.get("proverb") === "1";
  return parseConfig(c);
}
