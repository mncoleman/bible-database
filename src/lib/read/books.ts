import Bible from "@/lib/bible/bible";
import { BOOK_WORDS } from "@/lib/plan/book-words";

export type Book = { id: string; name: string; chapters: number; index: number; newTestament: boolean };
export type Ref = { book: string; chapter: number; start?: number; end?: number };

/** All 66 books, keyed by the short ids used in reader links ("Gen", "1Cor"). */
export const BOOKS: Book[] = BOOK_WORDS.map(([id, words], index) => ({
  id,
  name: Bible.getBookName(index + 1),
  chapters: words.length,
  index,
  newTestament: index >= 39,
}));

const byId = new Map(BOOKS.map((b) => [b.id, b]));
export const getBook = (id: string) => byId.get(id);

/** "Psalm 23:1-3", "Romans 8". */
export function formatRef({ book, chapter, start, end }: Ref) {
  const name = book === "Ps" ? "Psalm" : (getBook(book)?.name ?? book);
  return `${name} ${chapter}${start ? `:${start}${end ? `-${end}` : ""}` : ""}`;
}

export const readHref = ({ book, chapter, start, end }: Ref) =>
  `/read/${book}/${chapter}${start ? `#v${start}${end ? `-${end}` : ""}` : ""}`;

/** Reads "Rom.8.28" or "Ps.1.1-3", the form the cross-references use. */
export function parseTarget(target: string): Ref | null {
  const m = /^([A-Za-z0-9]+)\.(\d{1,3})\.(\d{1,3})(?:-(\d{1,3}))?$/.exec(target);
  const book = m && getBook(m[1]);
  if (!book) return null;
  const chapter = Number(m[2]);
  const start = Number(m[3]);
  const end = Number(m[4] ?? 0);
  if (chapter < 1 || chapter > book.chapters || start < 1) return null;
  return { book: book.id, chapter, start, ...(end > start ? { end } : {}) };
}

export function neighbors({ index }: Book, chapter: number): { prev: Ref | null; next: Ref | null } {
  const before = BOOKS[index - 1];
  const after = BOOKS[index + 1];
  const { id, chapters } = BOOKS[index];
  return {
    prev:
      chapter > 1
        ? { book: id, chapter: chapter - 1 }
        : before
          ? { book: before.id, chapter: before.chapters }
          : null,
    next:
      chapter < chapters ? { book: id, chapter: chapter + 1 } : after ? { book: after.id, chapter: 1 } : null,
  };
}
