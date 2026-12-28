"use client";

import { useState, useMemo, useCallback } from "react";
import { format, parseISO } from "date-fns";
import { Check, ChevronsDownUp, ChevronsUpDown, X } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  useFilteredLogEntries,
  useLogEntries,
  useLogEntriesByDate,
  useCreateLogEntry,
  useDeleteLogEntry,
} from "@/hooks/use-log-entries";
import { useDayGoals } from "@/hooks/use-day-goals";
import { useUserSettings } from "@/hooks/use-user-settings";
import Bible from "@/lib/bible/bible";
import type { VerseRange } from "@/lib/bible/bible";
import type { BibleBook } from "@/lib/bible/bible-books";
import { useTodayString } from "@/hooks/use-today";
import { useReadingPlan } from "@/hooks/use-reading-plan";
import { catchUpChapters, paceFor } from "@/lib/plan/pace";
import { toast } from "sonner";

export default function ChecklistPage() {
  const { data: settings, isPending: settingsPending } = useUserSettings();
  const { data: plan, isPending: planPending } = useReadingPlan();
  const { data: entries = [], isLoading } = useFilteredLogEntries(settings?.look_back_date);
  const today = useTodayString();
  const { data: todayEntries = [] } = useLogEntriesByDate(today);
  const books = Bible.getBooks();
  const { data: everyEntry } = useLogEntries();
  const createEntry = useCreateLogEntry();
  const deleteEntry = useDeleteLogEntry();

  // Track chapters with in-flight mutations to prevent double-taps
  const [pendingChapters, setPendingChapters] = useState<Set<string>>(
    () => new Set()
  );

  // Track recent toggle animations: chapterKey → "check" | "uncheck" | nonce string
  // The nonce changes per toggle so React remounts the overlay and replays the animation.
  const [toggleAnims, setToggleAnims] = useState<
    Map<string, { kind: "check" | "uncheck"; nonce: number }>
  >(() => new Map());

  const ranges: VerseRange[] = useMemo(
    () => entries.map((e) => ({ startVerseId: e.start_verse_id, endVerseId: e.end_verse_id })),
    [entries]
  );

  const goals = useDayGoals();
  const dailyGoal = goals.current(today);
  const todayVerseCount = todayEntries.reduce(
    (sum, entry) =>
      sum + Bible.countRangeVerses(entry.start_verse_id, entry.end_verse_id),
    0
  );
  const dailyProgress = Math.min((todayVerseCount / dailyGoal) * 100, 100);

  const [compact, setCompact] = useState(true);

  // Set when switching from compact to everything, so the books that come back
  // can fade in.
  const [justRevealed, setJustRevealed] = useState(false);

  const readByBook = useMemo(
    () => new Map(books.map((b) => [b.bibleOrder, Bible.countUniqueBookRangeVerses(b.bibleOrder, ranges)])),
    [books, ranges]
  );
  const completedBookIds = useMemo(
    () =>
      new Set(
        books
          .filter((b) => readByBook.get(b.bibleOrder)! >= Bible.getBookVerseCount(b.bibleOrder))
          .map((b) => String(b.bibleOrder))
      ),
    [books, readByBook]
  );

  // Catch-up indicator: how many verses behind the reading plan
  const catchupMap = useMemo(() => {
    // A saved plan knows exactly which chapters are late.
    if (plan) return catchUpChapters(plan, everyEntry ?? [], today);

    const map = new Map<string, number>(); // "bookIndex-chapter" → fraction 0–1
    const pace = paceFor({
      plan: null,
      entries,
      start: settings?.look_back_date ?? null,
      end: settings?.goal_end_date ?? null,
      dailyGoal: goals.usual,
      today,
    });
    let versesLeft = Math.max(0, pace?.behind ?? 0);
    if (!versesLeft) return map;
    const bookCount = Bible.getBookCount();

    for (let bookIdx = 1; bookIdx <= bookCount && versesLeft > 0; bookIdx++) {
      const chapterCount = Bible.getBookChapterCount(bookIdx);
      for (let ch = 1; ch <= chapterCount && versesLeft > 0; ch++) {
        const totalChVerses = Bible.getChapterVerseCount(bookIdx, ch);
        const readChVerses = Bible.countUniqueBookChapterRangeVerses(bookIdx, ch, ranges);
        const unreadChVerses = totalChVerses - readChVerses;

        if (unreadChVerses <= 0) continue; // fully read

        if (versesLeft >= unreadChVerses) {
          // Entire unread portion is part of catch-up
          map.set(`${bookIdx}-${ch}`, unreadChVerses / totalChVerses);
          versesLeft -= unreadChVerses;
        } else {
          // Partial catch-up
          map.set(`${bookIdx}-${ch}`, versesLeft / totalChVerses);
          versesLeft = 0;
        }
      }
    }

    return map;
  }, [plan, everyEntry, entries, today, ranges, settings?.look_back_date, settings?.goal_end_date, goals.usual]);

  const visibleBooks = compact
    ? books.filter((b) => !completedBookIds.has(String(b.bibleOrder)))
    : books;


  const handleChapterToggle = useCallback((bookIndex: number, chapter: number, isComplete: boolean) => {
    const chapterKey = `${bookIndex}-${chapter}`;
    if (pendingChapters.has(chapterKey)) return;

    setPendingChapters((prev) => new Set(prev).add(chapterKey));
    const clearPending = () =>
      setPendingChapters((prev) => {
        const next = new Set(prev);
        next.delete(chapterKey);
        return next;
      });

    // Only today's own tick can be undone here. The same chapter may have been
    // read on other days, and one tap must not erase those.
    const chStart = Bible.makeVerseId(bookIndex, chapter, 1);
    const chEnd = Bible.makeVerseId(bookIndex, chapter, Bible.getChapterVerseCount(bookIndex, chapter));
    const toDelete = isComplete
      ? entries.filter((e) => e.date === today && e.start_verse_id === chStart && e.end_verse_id === chEnd)
      : [];
    if (isComplete && toDelete.length === 0) {
      clearPending();
      const whole = entries
        .filter((e) => e.start_verse_id <= chStart && e.end_verse_id >= chEnd)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      toast.message(
        whole
          ? `This was logged ${whole.date === today ? "today with other chapters" : `on ${format(parseISO(whole.date), "MMM d, yyyy")}`}.`
          : "This chapter was logged in parts.",
        { description: "You can change it on the Calendar page." }
      );
      return;
    }

    // Trigger toggle animation overlay (green check or red X)
    setToggleAnims((prev) => {
      const next = new Map(prev);
      next.set(chapterKey, {
        kind: isComplete ? "uncheck" : "check",
        nonce: Date.now(),
      });
      return next;
    });

    if (isComplete) {
      let remaining = toDelete.length;
      toDelete.forEach((e) => {
        deleteEntry.mutate(e.id, {
          onError: (error) => toast.error(error.message),
          onSettled: () => {
            remaining--;
            if (remaining <= 0) clearPending();
          },
        });
      });
    } else {
      // Check: create entry for the full chapter
      const lastVerse = Bible.getChapterVerseCount(bookIndex, chapter);
      createEntry.mutate({
        date: today,
        start_verse_id: Bible.makeVerseId(bookIndex, chapter, 1),
        end_verse_id: Bible.makeVerseId(bookIndex, chapter, lastVerse),
      }, {
        onError: (error) => toast.error(error.message),
        onSettled: clearPending,
      });
    }
  }, [pendingChapters, entries, today, createEntry, deleteEntry]);

  if (isLoading || settingsPending || planPending) {
    return (
      <div>
        <h1 className="text-2xl font-bold mb-6">Checklist</h1>
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Checklist</h1>
        {completedBookIds.size > 0 && (
          <Button variant="ghost" size="sm" onClick={() => { setJustRevealed(compact); setCompact(!compact); }} className="gap-1.5 text-muted-foreground">
            {compact ? (
              <>
                <ChevronsUpDown className="h-4 w-4" />
                Show finished books
              </>
            ) : (
              <>
                <ChevronsDownUp className="h-4 w-4" />
                Hide finished books
              </>
            )}
          </Button>
        )}
      </div>

      {/* Daily Goal — sticky */}
      <div
        className="sticky top-14 z-10 px-4 py-3 space-y-2 rounded-lg"
        style={{
          backgroundColor: "var(--glass-bg)",
          backdropFilter: "blur(40px) saturate(var(--glass-saturate))",
          WebkitBackdropFilter: "blur(40px) saturate(var(--glass-saturate))",
          boxShadow: "var(--glass-shadow)",
          border: "1px solid var(--glass-border)",
        }}
      >
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Daily Goal</span>
          <span>
            {todayVerseCount} / {dailyGoal} verses ({dailyProgress.toFixed(0)}%)
          </span>
        </div>
        <Progress value={dailyProgress} aria-label="Daily goal" className="bg-muted" />
      </div>

      <Accordion type="multiple" className="w-full">
        {visibleBooks.map((book) => {
          const totalVerses = Bible.getBookVerseCount(book.bibleOrder);
          const readVerses = readByBook.get(book.bibleOrder)!;
          const isComplete = readVerses >= totalVerses;
          const fadeIn = justRevealed && isComplete;
          const pct =
            totalVerses > 0
              ? ((readVerses / totalVerses) * 100).toFixed(0)
              : "0";

          return (
            <AccordionItem
              key={book.bibleOrder}
              data-guide="checklist"
              value={String(book.bibleOrder)}
              className={fadeIn ? "animate-fade-in" : undefined}
            >
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3 flex-1">
                  {isComplete && <Check className="h-4 w-4 text-primary" />}
                  <span className={cn("font-medium", isComplete && "text-primary")}>
                    {book.name}
                  </span>
                  <Badge variant={isComplete ? "default" : "secondary"} className="text-xs">
                    {pct}%
                  </Badge>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <ChapterGrid
                  book={book}
                  ranges={ranges}
                  pendingChapters={pendingChapters}
                  catchupMap={catchupMap}
                  toggleAnims={toggleAnims}
                  setToggleAnims={setToggleAnims}
                  onToggle={handleChapterToggle}
                />
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}

type ToggleAnims = Map<string, { kind: "check" | "uncheck"; nonce: number }>;

/** Its own component so only open books work out their chapters. */
function ChapterGrid({
  book,
  ranges: allRanges,
  pendingChapters,
  catchupMap,
  toggleAnims,
  setToggleAnims,
  onToggle,
}: {
  book: BibleBook;
  ranges: VerseRange[];
  pendingChapters: Set<string>;
  catchupMap: Map<string, number>;
  toggleAnims: ToggleAnims;
  setToggleAnims: React.Dispatch<React.SetStateAction<ToggleAnims>>;
  onToggle: (book: number, chapter: number, isComplete: boolean) => void;
}) {
  const ranges = useMemo(() => {
    const from = Bible.makeVerseId(book.bibleOrder, 0, 0);
    const to = Bible.makeVerseId(book.bibleOrder + 1, 0, 0);
    return allRanges.filter((r) => r.startVerseId < to && r.endVerseId >= from);
  }, [allRanges, book.bibleOrder]);

  return (
    // Five across on phones. Wider screens fit more squares, not bigger ones.
    <div className="grid grid-cols-5 gap-1.5 py-1 sm:grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))]">
      {Array.from({ length: book.chapterCount }, (_, i) => i + 1).map(
        (ch) => {
          const chapterVerses = Bible.getChapterVerseCount(
            book.bibleOrder,
            ch
          );
          const chapterRead =
            Bible.countUniqueBookChapterRangeVerses(
              book.bibleOrder,
              ch,
              ranges
            );
          const chapterComplete = chapterRead >= chapterVerses;
          const chapterPartial = chapterRead > 0 && !chapterComplete;
          const chapterKey = `${book.bibleOrder}-${ch}`;
          const isPending = pendingChapters.has(chapterKey);
          const catchupFraction = catchupMap.get(chapterKey) ?? 0;
          const hasCatchup = catchupFraction > 0 && !chapterComplete;
          const toggleAnim = toggleAnims.get(chapterKey);

          return (
            <button
              key={ch}
              type="button"
              disabled={isPending}
              aria-label={`${book.name} chapter ${ch}${chapterComplete ? ", complete" : chapterPartial ? ", partial" : ""}${hasCatchup ? `, ${Math.round(catchupFraction * 100)}% catch-up` : ""}`}
              onClick={() => onToggle(book.bibleOrder, ch, chapterComplete)}
              className={cn(
                "relative flex items-center justify-center rounded-md text-xs font-medium border cursor-pointer transition-colors aspect-square overflow-hidden",
                chapterComplete &&
                  "bg-primary text-primary-foreground border-primary hover:bg-primary/80",
                chapterPartial &&
                  "bg-primary/20 border-primary/50 hover:bg-primary/30",
                hasCatchup &&
                  "border-blue-500/50",
                !chapterComplete &&
                  !chapterPartial &&
                  !hasCatchup &&
                  "bg-muted border-border hover:bg-accent"
              )}
            >
              {hasCatchup && (
                <span
                  className="absolute top-0 left-0 h-full bg-blue-500/25 dark:bg-blue-400/30"
                  style={{ width: `${catchupFraction * 100}%` }}
                />
              )}
              <span className="relative text-xl leading-none">{ch}</span>
              {chapterComplete && (
                <Check className="absolute top-1 right-1 h-4 w-4" />
              )}
              <span className={cn(
                "absolute bottom-1 left-1 text-[0.7rem] leading-none tabular-nums",
                chapterComplete ? "opacity-80" : "opacity-75"
              )}>
                {chapterVerses}
              </span>
              {toggleAnim && (
                <span
                  key={toggleAnim.nonce}
                  aria-hidden
                  className="animate-checklist-toggle pointer-events-none absolute top-1/2 left-1/2 z-10"
                  onAnimationEnd={() => {
                    setToggleAnims((prev) => {
                      const next = new Map(prev);
                      const cur = next.get(chapterKey);
                      if (cur && cur.nonce === toggleAnim.nonce) {
                        next.delete(chapterKey);
                      }
                      return next;
                    });
                  }}
                >
                  {toggleAnim.kind === "check" ? (
                    <Check
                      className="h-12 w-12 text-green-500"
                      strokeWidth={3}
                    />
                  ) : (
                    <X
                      className="h-12 w-12 text-red-500"
                      strokeWidth={3}
                    />
                  )}
                </span>
              )}
            </button>
          );
        }
      )}
    </div>
  );
}
