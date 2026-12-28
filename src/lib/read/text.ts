import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { brotliDecompress } from "node:zlib";
import type { Book } from "./books";
import { hasBook, type Translation } from "./translations";

type Chapters = (string | null)[][];

const ROOT = path.join(process.cwd(), "data/bible");
const unzip = promisify(brotliDecompress);

// A book is up to 250 KB of text, so keep only the ones being read.
const MAX_CACHED = 60;
const cache = new Map<string, Promise<Chapters>>();

/** One book, from the files made by scripts/build-bible-texts.mjs. */
export async function loadBook(t: Translation, book: Book): Promise<Chapters | null> {
  if (!hasBook(t, book)) return null;
  const key = `${t.id}/${book.id}`;
  let found = cache.get(key);
  if (found) {
    cache.delete(key); // re-added below as the most recent
  } else {
    found = fs.readFile(path.join(ROOT, `${key}.json.br`)).then(async (raw) => JSON.parse(String(await unzip(raw))));
    found.catch(() => cache.delete(key));
  }
  cache.set(key, found);
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  return found;
}

/** Verse texts in order, null where the translation has no such verse. */
export async function loadChapter(t: Translation, book: Book, chapter: number) {
  const verses = (await loadBook(t, book))?.[chapter - 1];
  return verses?.some(Boolean) ? verses : null;
}

/** `{ "chapter.verse": ["Rom.8.28", ...] }`, best first. */
export async function loadCrossReferences(book: Book): Promise<Record<string, string[]>> {
  return JSON.parse(await fs.readFile(path.join(ROOT, `xrefs/${book.id}.json`), "utf8"));
}
