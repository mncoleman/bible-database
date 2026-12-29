"use client";

import { use, useState } from "react";
import { notFound } from "next/navigation";
import { ChapterLink } from "@/components/simple/chapter-link";
import { Loading, Page, TextButton } from "@/components/simple/ui";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { useReading } from "@/hooks/use-reading";
import { BOOK_START, CHAPTERS, bookName } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

export default function BookPage({ params }: { params: Promise<{ bookIndex: string }> }) {
  const raw = use(params).bookIndex;
  const b = Number(raw) - 1;
  if (!/^\d{1,2}$/.test(raw) || b < 0 || b > 65) notFound();
  const { progress: read, running, toggleChapter, loading } = useReading();
  const url = useChapterUrl();
  const [marking, setMarking] = useState(false);
  const chapters = Array.from({ length: (BOOK_START[b + 1] ?? CHAPTERS.length) - BOOK_START[b] }, (_, i) => BOOK_START[b] + i);
  const done = chapters.filter((x) => read.has(x)).length;

  return (
    <Page
      title={bookName(b)}
      back={{ href: b >= 39 ? "/books?t=new" : "/books", label: "Bible" }}
      note={loading ? "\u00a0" : marking ? "Tap the chapters you've read" : `${done} of ${chapters.length} read`}
      // Without a running plan there is nothing to mark toward.
      action={running && <TextButton aria-pressed={marking} onClick={() => setMarking(!marking)}>{marking ? "Done" : "Mark read"}</TextButton>}
    >
      {loading ? (
        <Loading />
      ) : (
        <ul className="grid grid-cols-5 gap-2.5 sm:grid-cols-8">
          {chapters.map((x) => {
            const on = read.has(x);
            const look = cn(
              "flex aspect-square w-full items-center justify-center rounded-xl text-lg font-semibold tabular-nums outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
              on ? "bg-primary text-primary-foreground" : "bg-(--glass-bg) shadow-(--card-shadow) active:bg-muted",
              marking && !on && "ring-2 ring-inset ring-primary/35"
            );
            const label = `${bookName(b)} ${CHAPTERS[x].c}${on ? ", read" : ""}`;
            return (
              <li key={x}>
                {marking ? (
                  <button type="button" aria-pressed={on} aria-label={label} onClick={() => toggleChapter(x)} className={look}>
                    {CHAPTERS[x].c}
                  </button>
                ) : (
                  <ChapterLink url={url(x)} aria-label={label} className={look}>
                    {CHAPTERS[x].c}
                  </ChapterLink>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
