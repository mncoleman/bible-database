"use client";

import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { ChapterButton } from "@/components/plan/chapter-button";
import { Button } from "@/components/ui/button";
import { swipeHaptics, type SwipeHaptics } from "@/lib/drag-haptic";
import {
  CHAPTERS,
  WEEKDAYS,
  bookName,
  dateOf,
  isDayRead,
  minutesText,
  runText,
  shortDate,
  type PlanDay,
} from "@/lib/plan/plan";

/** Holds the chapter buttons, and the switch over them that iPhones need to tick. */
function Chapters({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const haptics = useRef<SwipeHaptics>(null);
  useEffect(() => {
    const made = swipeHaptics(box.current!);
    haptics.current = made;
    return () => made?.remove();
  }, []);
  // Another day has other chapters, in other places.
  useEffect(() => haptics.current?.fit());
  return (
    <div ref={box} className="relative">
      <div className="space-y-3">{children}</div>
    </div>
  );
}

/** A button for every chapter of a day, by book. Tapping one opens it, and
 *  swiping marks it. */
export function DayChapters({
  day,
  read,
  chapterUrl,
  onToggleChapter,
  holds,
}: {
  day: PlanDay;
  read: ReadonlySet<number>;
  chapterUrl: (x: number) => string;
  /** Returns false when the chapter can't be marked. */
  onToggleChapter: (x: number) => boolean;
  /** Holding a chapter marks it too. */
  holds?: boolean;
}) {
  const books = new Map<number, number[]>();
  for (const x of new Set([...day.ch, ...day.extra])) {
    const { b } = CHAPTERS[x];
    books.set(b, [...(books.get(b) ?? []), x]);
  }
  if (!books.size) return <p className="text-sm text-muted-foreground">Nothing new to read. Use it to catch up.</p>;
  return (
    <Chapters>
      {[...books].map(([b, list]) => (
        <div key={b} className="space-y-1.5">
          <p className="text-sm font-medium">{bookName(b)}</p>
          <div className="flex flex-wrap gap-1.5">
            {list.map((x) => (
              <ChapterButton
                key={x}
                url={chapterUrl(x)}
                label={runText({ a: x, z: x })}
                read={read.has(x)}
                holds={holds}
                onToggle={() => onToggleChapter(x)}
              >
                {CHAPTERS[x].c}
              </ChapterButton>
            ))}
          </div>
        </div>
      ))}
    </Chapters>
  );
}

/** One day's reading, with a link to every chapter. */
export function DayCardBody({
  day,
  today,
  title,
  detail,
  read,
  busy,
  chapterUrl,
  onToggle,
  onToggleChapter,
  children,
}: {
  day: PlanDay;
  today: number;
  /** In place of the date. */
  title?: string;
  detail: string;
  read: ReadonlySet<number>;
  busy?: boolean;
  chapterUrl: (x: number) => string;
  onToggle: () => void;
  /** Returns false when the chapter can't be marked. */
  onToggleChapter: (x: number) => boolean;
  children?: React.ReactNode;
}) {
  const done = isDayRead(day, read);
  const lead = day.d === today ? "Today, " : day.d === today + 1 ? "Tomorrow, " : "";
  const time = minutesText(day.words);
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">
            {title ?? `${lead}${WEEKDAYS[dateOf(day.d).w]} ${shortDate(day.d)}`}
          </h3>
          <p className="text-sm text-muted-foreground">
            {detail}
            {time && `, about ${time}`}
          </p>
        </div>
        {children}
      </div>
      <DayChapters day={day} read={read} chapterUrl={chapterUrl} onToggleChapter={onToggleChapter} />
      {day.ch.length > 0 && (
        <Button
          variant={done ? "outline" : "default"}
          aria-pressed={done}
          disabled={busy}
          onClick={onToggle}
          className="relative z-10"
        >
          {done && <Check className="h-4 w-4" />}
          {done ? "Read" : "Mark as read"}
        </Button>
      )}
    </div>
  );
}
