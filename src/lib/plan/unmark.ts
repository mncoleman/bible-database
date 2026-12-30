import { chapterRange } from "./plan";

type Entry = { id: string; date: string; start_verse_id: number; end_verse_id: number };

/** What to delete and what to save again so these chapters are no longer read.
 *  A longer entry keeps the rest of what it covered.
 *  `early` is reading from before they joined the plan: it counts, but isn't the
 *  plan's to undo. `waiting` is an entry still being saved, with no id yet. */
export function unmarkChapters(entries: readonly Entry[], chapters: number[], since: string, joined: string) {
  const list = [...chapters].sort((a, b) => a - b).map((x) => ({ x, ...chapterRange(x) }));
  const gone: string[] = [];
  const pieces: Omit<Entry, "id">[] = [];
  const found = new Set<number>();
  let early = false;
  let waiting = false;
  for (const e of entries) {
    if (e.date < since) continue;
    const hit = list.filter((c) => e.start_verse_id <= c.end && e.end_verse_id >= c.start);
    if (!hit.length) continue;
    hit.forEach((c) => found.add(c.x));
    if (e.id.startsWith("temp-")) {
      waiting = true;
      continue;
    }
    if (e.date < joined) {
      early = true;
      continue;
    }
    gone.push(e.id);
    let from = e.start_verse_id;
    for (const c of hit) {
      if (from < c.start) pieces.push({ date: e.date, start_verse_id: from, end_verse_id: chapterRange(c.x - 1).end });
      from = e.end_verse_id > c.end ? chapterRange(c.x + 1).start : Infinity;
    }
    if (from <= e.end_verse_id) pieces.push({ date: e.date, start_verse_id: from, end_verse_id: e.end_verse_id });
  }
  // Counted as read without an entry, from when the plan was rearranged.
  if (found.size < list.length) early = true;
  // Already saved by a try that only got halfway.
  const kept = new Set(entries.filter((e) => !gone.includes(e.id)).map(key));
  const rest = pieces.filter((p) => !kept.has(key(p)));
  return { gone, rest, early, waiting };
}

const key = (e: Omit<Entry, "id">) => `${e.date} ${e.start_verse_id} ${e.end_verse_id}`;
