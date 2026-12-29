import { chapterRange } from "./plan";

type Entry = { id: string; date: string; start_verse_id: number; end_verse_id: number };

/** What to delete and what to save again so these chapters are no longer read.
 *  A longer entry keeps the rest of what it covered. An entry never leaves its
 *  book, so the chapters beside one inside it are in that book too. */
export function unmarkChapters(entries: readonly Entry[], chapters: number[], since: string, joined: string) {
  const list = [...chapters].sort((a, b) => a - b).map((x) => ({ x, ...chapterRange(x) }));
  const gone: string[] = [];
  const rest: Omit<Entry, "id">[] = [];
  let early = false;
  for (const e of entries) {
    if (e.date < since) continue;
    const hit = list.filter((c) => e.start_verse_id <= c.end && e.end_verse_id >= c.start);
    if (!hit.length) continue;
    // Reading logged before they joined counts, but isn't the plan's to undo.
    if (e.date < joined || e.id.startsWith("temp-")) {
      early = true;
      continue;
    }
    gone.push(e.id);
    let from = e.start_verse_id;
    for (const c of hit) {
      if (from < c.start) rest.push({ date: e.date, start_verse_id: from, end_verse_id: chapterRange(c.x - 1).end });
      from = e.end_verse_id > c.end ? chapterRange(c.x + 1).start : Infinity;
    }
    if (from <= e.end_verse_id) rest.push({ date: e.date, start_verse_id: from, end_verse_id: e.end_verse_id });
  }
  return { gone, rest, early };
}
