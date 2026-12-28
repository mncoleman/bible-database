"use client";

import { readingLink } from "@/lib/bible/bible-apps";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  children?: React.ReactNode;
}) {
  const done = isDayRead(day, read);
  const books = new Map<number, number[]>();
  for (const x of new Set([...day.ch, ...day.extra])) {
    const { b } = CHAPTERS[x];
    books.set(b, [...(books.get(b) ?? []), x]);
  }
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
      {books.size === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing new to read. Use it to catch up.</p>
      ) : (
        <div className="space-y-3">
          {[...books].map(([b, list]) => (
            <div key={b} className="space-y-1.5">
              <p className="text-sm font-medium">{bookName(b)}</p>
              <div className="flex flex-wrap gap-1.5">
                {list.map((x) => (
                  <a
                    key={x}
                    {...readingLink(chapterUrl(x))}
                    aria-label={`Read ${runText({ a: x, z: x })}`}
                    className={`relative z-10 flex h-9 min-w-9 items-center justify-center rounded-md border px-2 text-sm tabular-nums transition-colors ${
                      read.has(x)
                        ? "border-transparent bg-primary text-primary-foreground"
                        : "border-foreground/15 hover:bg-foreground/10"
                    }`}
                  >
                    {CHAPTERS[x].c}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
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
