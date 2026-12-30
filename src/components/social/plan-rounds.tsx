"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Surface } from "@/components/simple/ui";
import { useToday } from "@/hooks/use-today";
import { CHALLENGE_PLANS, count, currentCycle, dateOf, cycle, freshConfig, nextCycle, shortDate, toHash, type Cycle } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

const left = (end: number, today: number) => (end === today ? "Last day" : `${count(end - today, "day")} left`);
const until = (start: number, today: number) => (start - today === 1 ? "Starts tomorrow" : `Starts in ${count(start - today, "day")}`);

/** Where each of the group's plans is today. One opens to all its dates this
 *  year and the next one after. */
export function PlanRounds() {
  const today = useToday();
  const [open, setOpen] = useState<string | null>(null);
  if (today === null) return <div role="status" aria-label="Loading" className="h-96 animate-pulse rounded-xl bg-skeleton" />;
  return (
    <Surface className="overflow-hidden">
      <ul className="divide-y divide-border">
        {CHALLENGE_PLANS.map((p) => {
          const now = currentCycle(p, today);
          const day = today - now.start + 1;
          const days = now.end - now.start + 1;
          const on = open === p.id;
          const year = dateOf(today).y;
          const rounds: Cycle[] = [...p.starts.map((_, i) => cycle(p, year, i)), nextCycle(cycle(p, year, p.starts.length - 1))];
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-expanded={on}
                onClick={() => setOpen(on ? null : p.id)}
                className="block w-full px-5 py-4 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted active:bg-muted"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="text-lg font-semibold">{p.name}</span>
                  <span className="flex items-center gap-1.5 text-sm font-medium whitespace-nowrap">
                    {left(now.end, today)}
                    <ChevronDown aria-hidden className={cn("h-4 w-4 text-muted-foreground transition-transform motion-reduce:transition-none", on && "rotate-180")} />
                  </span>
                </span>
                <span className="mt-2.5 block h-2 overflow-hidden rounded-full bg-foreground/10">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${(day / days) * 100}%` }} />
                </span>
                <span className="mt-2 flex justify-between gap-3 text-sm text-muted-foreground tabular-nums">
                  <span>Day {day} of {days}</span>
                  <span>Ends {shortDate(now.end)}</span>
                </span>
              </button>
              {on && (
                <ul aria-label={`${p.name} dates`} className="divide-y divide-border border-t border-border bg-foreground/4">
                  {rounds.map((c) => {
                    const current = c.key === now.key;
                    const over = c.end < today;
                    const text = (
                      <>
                        <span className={cn("min-w-0 flex-1", over && "text-muted-foreground")}>{shortDate(c.start)} to {shortDate(c.end, c.year !== year)}</span>
                        <span className={cn("shrink-0 text-sm", current ? "font-medium text-success-text" : "text-muted-foreground")}>
                          {current ? "Now" : over ? "Finished" : until(c.start, today)}
                        </span>
                      </>
                    );
                    const look = "flex min-h-12 items-center gap-3 px-5 py-2.5";
                    return (
                      <li key={c.key}>
                        {over ? <div className={look}>{text}</div> : (
                          <Link href={`/plan#${toHash(freshConfig(c))}`} className={cn(look, "outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted active:bg-muted")}>{text}</Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </Surface>
  );
}
