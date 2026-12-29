"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Search } from "lucide-react";
import { ChapterLink } from "@/components/simple/chapter-link";
import { List, Loading, Page, Row, Segmented } from "@/components/simple/ui";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { useReading } from "@/hooks/use-reading";
import { BOOK_START, CHAPTERS, bookName, runText } from "@/lib/plan/plan";

const SECTIONS: { part: "old" | "new"; name: string; from: number; to: number }[] = [
  { part: "old", name: "Law", from: 0, to: 4 },
  { part: "old", name: "History", from: 5, to: 16 },
  { part: "old", name: "Poetry", from: 17, to: 21 },
  { part: "old", name: "Prophets", from: 22, to: 38 },
  { part: "new", name: "Gospels and Acts", from: 39, to: 43 },
  { part: "new", name: "Letters", from: 44, to: 64 },
  { part: "new", name: "Prophecy", from: 65, to: 65 },
];

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const chaptersIn = (b: number) => (BOOK_START[b + 1] ?? CHAPTERS.length) - BOOK_START[b];
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "john 3", "1cor 13" or "ps" to chapters and books. */
function find(q: string): { chapter: number | null; books: number[] } {
  const m = /^\s*(.*?[a-z].*?)\s*(\d+)?\s*$/i.exec(q);
  if (!m) return { chapter: null, books: [] };
  const want = plain(m[1]);
  const all = range(0, 65);
  const starts = all.filter((b) => plain(bookName(b)).startsWith(want));
  const books = starts.length ? starts : all.filter((b) => plain(bookName(b)).includes(want));
  const c = Number(m[2]);
  return { chapter: c && books.length && c <= chaptersIn(books[0]) ? BOOK_START[books[0]] + c - 1 : null, books };
}

export default function BooksPage() {
  return (
    <Page title="Bible">
      <Suspense>
        <Books />
      </Suspense>
    </Page>
  );
}

function Books() {
  const router = useRouter();
  const url = useChapterUrl();
  const part = useSearchParams().get("t") === "new" ? "new" : "old";
  const [q, setQ] = useState("");
  const { read, loading } = useReading();
  const found = useMemo(() => (q.trim() ? find(q) : null), [q]);
  const open = (x: number) => (url(x).startsWith("/") ? router.push(url(x)) : window.location.assign(url(x)));

  return (
    <>
      <form
        role="search"
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          if (found?.chapter != null) open(found.chapter);
          else if (found?.books.length) router.push(`/books/${found.books[0] + 1}`);
        }}
      >
        <Search aria-hidden className="absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          aria-label="Find a book or chapter"
          placeholder="Try John 3"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-13 w-full rounded-lg border border-input bg-(--glass-bg) pr-5 pl-12 text-lg outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </form>
      {found ? (
        <div aria-live="polite">
          {found.books.length ? (
            <List>
              {found.chapter !== null && <Row label={<b>{runText({ a: found.chapter, z: found.chapter })}</b>} value="Open" href={url(found.chapter)} external={!url(found.chapter).startsWith("/")} />}
              {found.books.slice(0, 6).map((b) => <Row key={b} label={bookName(b)} value={`${chaptersIn(b)} ch`} href={`/books/${b + 1}`} />)}
            </List>
          ) : (
            <p className="py-6 text-center text-muted-foreground">No book by that name.</p>
          )}
        </div>
      ) : (
        <>
          <Segmented
            label="Testament"
            value={part}
            options={[
              { value: "old", label: "Old Testament" },
              { value: "new", label: "New Testament" },
            ]}
            // In the address, so coming back from a book lands on the same list.
            onChange={(v) => router.replace(v === "new" ? "/books?t=new" : "/books", { scroll: false })}
          />
          <List>
            <Row label="Checklist" note="Tick off many chapters at once" href="/checklist" />
          </List>
          {loading ? (
            <Loading />
          ) : (
            SECTIONS.filter((s) => s.part === part).map((s) => (
              <section key={s.name}>
                <h2 className="mb-3 text-lg font-semibold tracking-tight">{s.name}</h2>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {range(s.from, s.to).map((b) => {
                    const chapters = range(BOOK_START[b], BOOK_START[b] + chaptersIn(b) - 1);
                    return <Tile key={b} b={b} percent={(chapters.filter((x) => read.has(x)).length / chapters.length) * 100} url={chapters.length === 1 ? url(chapters[0]) : null} />;
                  })}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </>
  );
}

/** A book, filling up as it's read. */
function Tile({ b, percent, url }: { b: number; percent: number; url: string | null }) {
  const look =
    "flex h-full min-h-19 flex-col justify-between gap-2.5 rounded-xl border border-border bg-(--glass-bg) px-3.5 py-3.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-muted";
  const inside = (
    <>
      <span className="flex items-center justify-between gap-1 text-[0.9375rem] font-semibold">
        {bookName(b)}
        {percent >= 100 && <Check aria-label="Read" className="h-5 w-5 shrink-0 text-primary" strokeWidth={3} />}
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-foreground/8" role="img" aria-label={`${Math.floor(percent)}% read`}>
        <span className={`block h-full rounded-full ${percent >= 100 ? "bg-primary" : "bg-primary/60"}`} style={{ width: `${percent && Math.max(percent, 6)}%` }} />
      </span>
    </>
  );
  // A one-chapter book opens straight away.
  return <li>{url ? <ChapterLink url={url} className={look}>{inside}</ChapterLink> : <Link href={`/books/${b + 1}`} className={look}>{inside}</Link>}</li>;
}
