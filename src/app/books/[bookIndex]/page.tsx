"use client";

import { use, useRef } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, BookOpen, Check, ExternalLink, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SegmentBar } from "@/components/bible/segment-bar";
import { ProgressBar } from "@/components/bible/progress-bar";
import { useCreateLogEntry, useDeleteLogEntry, useFilteredLogEntries, useLogEntriesByDate } from "@/hooks/use-log-entries";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import { useTodayString } from "@/hooks/use-today";
import { useUserSettings } from "@/hooks/use-user-settings";
import Bible from "@/lib/bible/bible";
import type { VerseRange } from "@/lib/bible/bible";
import { getAppReadingUrl, readingLink } from "@/lib/bible/bible-apps";

export default function BookDetailPage({
  params,
}: {
  params: Promise<{ bookIndex: string }>;
}) {
  const { bookIndex: bookIndexStr } = use(params);
  const bookIndex = parseInt(bookIndexStr);
  if (isNaN(bookIndex) || bookIndex < 1 || bookIndex > 66) notFound();
  const { data: settings, isPending: settingsPending } = useUserSettings();
  const { data: entries = [], isLoading } = useFilteredLogEntries(settings?.look_back_date);
  const today = useTodayString();
  const { data: todayEntries = [] } = useLogEntriesByDate(today);
  const reading = useReadingPreferences();
  const createEntry = useCreateLogEntry();
  const deleteEntry = useDeleteLogEntry();
  // Chapters being saved, so a double tap doesn't log one twice.
  const saving = useRef(new Set<number>());
  const save = (chapter: number, change: () => Promise<unknown>) => {
    if (saving.current.has(chapter)) return;
    saving.current.add(chapter);
    change()
      .catch((error: Error) => toast.error(error.message))
      .finally(() => saving.current.delete(chapter));
  };

  const ranges: VerseRange[] = entries.map((e) => ({
    startVerseId: e.start_verse_id,
    endVerseId: e.end_verse_id,
  }));

  const bookName = Bible.getBookName(bookIndex);
  const chapterCount = Bible.getBookChapterCount(bookIndex);
  const totalBookVerses = Bible.getBookVerseCount(bookIndex);
  const readBookVerses = Bible.countUniqueBookRangeVerses(bookIndex, ranges);

  if (isLoading || settingsPending) {
    return (
      <div>
        <h1 className="mb-6 text-2xl font-bold">{bookName}</h1>
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon">
          <Link href="/books" aria-label="All books">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h1 className="text-2xl font-bold">{bookName}</h1>
      </div>

      <ProgressBar
        label="Book Progress"
        current={readBookVerses}
        total={totalBookVerses}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {Array.from({ length: chapterCount }, (_, i) => i + 1).map(
          (chapterIndex) => {
            const segments = Bible.generateBookChapterSegments(
              bookIndex,
              chapterIndex,
              ranges
            );
            const chapterVerseCount = Bible.getChapterVerseCount(
              bookIndex,
              chapterIndex
            );
            const readVerses = Bible.countUniqueBookChapterRangeVerses(
              bookIndex,
              chapterIndex,
              ranges
            );
            const pct =
              chapterVerseCount > 0
                ? ((readVerses / chapterVerseCount) * 100).toFixed(0)
                : "0";
            const start = Bible.makeVerseId(bookIndex, chapterIndex, 1);
            const end = Bible.makeVerseId(bookIndex, chapterIndex, chapterVerseCount);
            // Only today's own entry for exactly this chapter can be undone here.
            const own = todayEntries.find((e) => e.start_verse_id === start && e.end_verse_id === end);
            const logged = !!own || todayEntries.some((e) => e.start_verse_id <= start && e.end_verse_id >= end);
            const url = getAppReadingUrl(reading.app, reading.version, bookIndex, chapterIndex);

            return (
              <Card key={chapterIndex} className="gap-3 p-3">
                <div className="flex justify-between items-center">
                  <span className="font-medium text-sm">
                    Chapter {chapterIndex}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {readVerses}/{chapterVerseCount} ({pct}%)
                  </span>
                </div>
                <SegmentBar segments={segments} />
                <div className="flex gap-2">
                  <Button asChild variant="outline" size="sm">
                    <a {...readingLink(url)} aria-label={`Open ${bookName} ${chapterIndex}`}>
                      {url.startsWith("/") ? <BookOpen /> : <ExternalLink />}
                      Open
                    </a>
                  </Button>
                  <Button
                    variant={logged ? "secondary" : "outline"}
                    size="sm"
                    aria-pressed={logged}
                    aria-label={`Log ${bookName} ${chapterIndex} for today`}
                    title={own ? "Logged today. Click to undo." : logged ? "Logged today with other chapters" : undefined}
                    onClick={() => {
                      if (own) save(chapterIndex, () => deleteEntry.mutateAsync(own.id));
                      else if (logged)
                        toast.message("This was logged today with other chapters.", {
                          description: "You can change it on the Calendar page.",
                        });
                      else
                        save(chapterIndex, () =>
                          createEntry.mutateAsync({ date: today, start_verse_id: start, end_verse_id: end })
                        );
                    }}
                  >
                    {logged ? <Check /> : <Plus />}
                    {logged ? "Logged today" : "Log"}
                  </Button>
                </div>
              </Card>
            );
          }
        )}
      </div>
    </div>
  );
}
