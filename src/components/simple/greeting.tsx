"use client";

import { useSocial } from "@/hooks/use-social";
import { cn } from "@/lib/utils";
import { MONTHS, WEEKDAYS, dateOf, shortDate } from "@/lib/plan/plan";

export const longDate = (n: number) => {
  const d = dateOf(n);
  return `${WEEKDAYS[d.w]}, ${MONTHS[d.m]} ${d.d}`;
};

/** The name, at the top of the home page. */
export function Greeting({ beside }: { /** There's a button at the end of its line. */ beside?: boolean }) {
  const { data: social, isPending } = useSocial();
  const name = social?.profile.name?.split(/\s+/)[0];
  return (
    <h1 className={cn("mb-2.5 min-h-9 pl-1.5 text-3xl font-bold tracking-tight break-words", beside && "pr-14")}>{isPending ? "" : name ? `Hey ${name}!` : "Hey!"}</h1>
  );
}

/** The date, centered over the first card's open edge. */
export const DayLine = ({ today }: { today: number | null }) => (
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
);
