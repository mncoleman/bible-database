"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ExternalLink, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LogEntryForm } from "@/components/forms/log-entry-form";
import { SegmentBar } from "@/components/bible/segment-bar";
import { useCreateLogEntry, useFilteredLogEntries } from "@/hooks/use-log-entries";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import { useTodayString } from "@/hooks/use-today";
import { useUserSettings } from "@/hooks/use-user-settings";
import Bible from "@/lib/bible/bible";
import type { VerseRange } from "@/lib/bible/bible";
import { getAppReadingUrl, readingLink } from "@/lib/bible/bible-apps";

const TESTAMENTS = [
  { name: "Old Testament", isNew: false },
  { name: "New Testament", isNew: true },
];

/** The first chapter with verses left to read, or the first when it's all read. */
function nextChapter(book: number, chapters: number, ranges: VerseRange[]) {
  for (let ch = 1; ch <= chapters; ch++) {
    if (Bible.countUniqueBookChapterRangeVerses(book, ch, ranges) < Bible.getChapterVerseCount(book, ch)) return ch;
  }
  return 1;
}

export default function BooksPage() {
  const { data: settings, isPending: settingsPending } = useUserSettings();
  const { data: entries, isLoading } = useFilteredLogEntries(settings?.look_back_date);
  const reading = useReadingPreferences();
  const today = useTodayString();
  const createEntry = useCreateLogEntry();
  const [formOpen, setFormOpen] = useState(false);
  const [chapter, setChapter] = useState<{ start_verse_id: number; end_verse_id: number }>();

  const books = useMemo(
    () =>
      Bible.getBooks().map((b) => {
        const from = Bible.makeVerseId(b.bibleOrder, 0, 0);
        const to = Bible.makeVerseId(b.bibleOrder + 1, 0, 0);
        const ranges = entries
          .filter((e) => e.start_verse_id < to && e.end_verse_id >= from)
          .map((e) => ({ startVerseId: e.start_verse_id, endVerseId: e.end_verse_id }));
        const read = Bible.countUniqueBookRangeVerses(b.bibleOrder, ranges);
        return {
          ...b,
          segments: Bible.generateBookSegments(b.bibleOrder, ranges),
          pct: ((read / Bible.getBookVerseCount(b.bibleOrder)) * 100).toFixed(0),
          next: nextChapter(b.bibleOrder, b.chapterCount, ranges),
        };
      }),
    [entries]
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Books</h1>

      {isLoading || settingsPending ? (
        <p className="text-muted-foreground text-sm">Loading...</p>
      ) : (
        TESTAMENTS.map((t) => (
          <div key={t.name}>
            <h2 className="text-lg font-semibold mb-3">{t.name}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {books
                .filter((b) => b.newTestament === t.isNew)
                .map((book) => {
                  const url = getAppReadingUrl(reading.app, reading.version, book.bibleOrder, book.next);
                  return (
                    <Card key={book.bibleOrder} className="relative gap-3 p-3 transition-colors hover:bg-accent/50">
                      <div className="flex items-center justify-between">
                        {/* Covers the card, so tapping anywhere but the buttons shows the chapters. */}
                        <Link
                          href={`/books/${book.bibleOrder}`}
                          className="text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
                        >
                          {book.name}
                        </Link>
                        <span className="text-xs text-muted-foreground">{book.pct}%</span>
                      </div>
                      <SegmentBar segments={book.segments} />
                      <div className="relative z-10 flex gap-2 self-start">
                        <Button asChild variant="outline" size="sm">
                          <a {...readingLink(url)} aria-label={`Open ${book.name} ${book.next}`}>
                            {url.startsWith("/") ? <BookOpen /> : <ExternalLink />}
                            {book.chapterCount > 1 ? `Open chapter ${book.next}` : "Open"}
                          </a>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`Log ${book.name}`}
                          onClick={() => {
                            setChapter({
                              start_verse_id: Bible.makeVerseId(book.bibleOrder, book.next, 1),
                              end_verse_id: Bible.makeVerseId(
                                book.bibleOrder,
                                book.next,
                                Bible.getChapterVerseCount(book.bibleOrder, book.next)
                              ),
                            });
                            setFormOpen(true);
                          }}
                        >
                          <Plus />
                          Log
                        </Button>
                      </div>
                    </Card>
                  );
                })}
            </div>
          </div>
        ))
      )}

      <LogEntryForm
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={(entry) => {
          setFormOpen(false);
          createEntry.mutate(entry, {
            onSuccess: () => toast.success(`${Bible.displayVerseRange(entry.start_verse_id, entry.end_verse_id)} logged`),
            onError: (error) => toast.error(error.message),
          });
        }}
        initialValues={chapter && { date: today, ...chapter }}
        isLoading={createEntry.isPending}
      />
    </div>
  );
}
