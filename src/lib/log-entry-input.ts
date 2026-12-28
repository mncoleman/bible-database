import Bible from "@/lib/bible/bible";

/** Rows one account may keep. The whole Bible chapter by chapter is 1,189. */
export const MAX_ENTRIES = 50_000;

const isVerse = (v: unknown): v is number => {
  if (typeof v !== "number" || !Number.isInteger(v)) return false;
  const { chapter, verse } = Bible.parseVerseId(v);
  return chapter > 0 && verse > 0 && Bible.verseExists(v);
};

export function isDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) && v >= "1900";
}

export type EntryInput = { date: string; start_verse_id: number; end_verse_id: number };

export function parseEntry(v: unknown): EntryInput | null {
  const e = (v ?? {}) as Record<string, unknown>;
  if (!isDate(e.date) || !isVerse(e.start_verse_id) || !isVerse(e.end_verse_id)) return null;
  if (e.start_verse_id > e.end_verse_id) return null;
  return { date: e.date, start_verse_id: e.start_verse_id, end_verse_id: e.end_verse_id };
}
