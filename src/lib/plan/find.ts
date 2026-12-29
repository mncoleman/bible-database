import { BOOK_START, CHAPTERS, bookName } from "@/lib/plan/plan";

export const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/** How many chapters a book has. */
export const chaptersIn = (b: number) => (BOOK_START[b + 1] ?? CHAPTERS.length) - BOOK_START[b];
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "john 3", "1cor 13" or "ps" to chapters and books. */
export function find(q: string): { chapter: number | null; books: number[] } {
  const m = /^\s*(.*?[a-z].*?)\s*(\d+)?\s*$/i.exec(q);
  if (!m) return { chapter: null, books: [] };
  const want = plain(m[1]);
  const all = range(0, 65);
  const starts = all.filter((b) => plain(bookName(b)).startsWith(want));
  const books = starts.length ? starts : all.filter((b) => plain(bookName(b)).includes(want));
  const c = Number(m[2]);
  return { chapter: c && books.length && c <= chaptersIn(books[0]) ? BOOK_START[books[0]] + c - 1 : null, books };
}
