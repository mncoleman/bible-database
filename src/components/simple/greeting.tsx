"use client";

import { useSocial } from "@/hooks/use-social";
import { cn } from "@/lib/utils";
import { MONTHS, WEEKDAYS, dateOf, shortDate } from "@/lib/plan/plan";

export const longDate = (n: number) => {
  const d = dateOf(n);
  return `${WEEKDAYS[d.w]}, ${MONTHS[d.m]} ${d.d}`;
};

/** The name, and the date centered over the card's open edge. A longer name
 *  runs on above the tab. */
export function Greeting({ today, beside }: { today: number | null; /** There's a button at the end of its line. */ beside?: boolean }) {
  const { data: social, isPending } = useSocial();
  const name = social?.profile.name?.split(/\s+/)[0];
  return (
    <div className="flex flex-col">
      <h1 className={cn("mb-2.5 min-h-9 w-max min-w-full pl-1.5 text-3xl font-bold tracking-tight break-words", beside ? "max-w-[calc(100vw-6.5rem)] sm:max-w-md" : "max-w-[calc(100vw-3rem)] lg:max-w-xl")}>{isPending ? "" : name ? `Hey ${name}!` : "Hey!"}</h1>
      <div className="flex h-11 items-center justify-center text-[0.875rem] whitespace-nowrap text-muted-foreground lg:justify-start lg:pl-1.5">
        {today !== null && (
          <p>
            {/* Phones get a short month, so long dates keep clear of the tab. */}
            <span className="max-sm:hidden">{longDate(today)}</span>
            <span className="max-[375px]:hidden sm:hidden">{WEEKDAYS[dateOf(today).w]}, {shortDate(today)}</span>
            <span className="min-[375px]:hidden">{WEEKDAYS[dateOf(today).w].slice(0, 3)}, {shortDate(today)}</span>
          </p>
        )}
      </div>
    </div>
  );
}
