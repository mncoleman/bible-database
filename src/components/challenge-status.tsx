"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useReadingPlan } from "@/hooks/use-reading-plan";
import { useToday } from "@/hooks/use-today";
import {
  CHALLENGE_PLANS,
  CHAPTERS,
  MONTHS,
  count,
  currentCycle,
  cycle,
  cycleByKey,
  cycleToJoin,
  dateOf,
  dayNumber,
  inGroupPlan,
  minutesText,
  nextCycle,
  shortDate,
} from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

function statusText(start: number, end: number, today: number) {
  if (today === start) return `Starts today, ends ${shortDate(end)}`;
  const ends = end === today ? "ends today" : end - today === 1 ? "ends tomorrow" : `ends ${shortDate(end)}`;
  return `Day ${today - start + 1} of ${end - start + 1}, ${ends}`;
}

function upNext(today: number) {
  const next = CHALLENGE_PLANS.map((p) => nextCycle(currentCycle(p, today)));
  const start = Math.min(...next.map((c) => c.start));
  const names = next.filter((c) => c.start === start).map((c) => c.plan.name);
  const who =
    names.length > 1 && names.length === CHALLENGE_PLANS.length
      ? "All the plans start over"
      : `${names.join(" and ")} ${names.length > 1 ? "start" : "starts"} over`;
  const when = start - today === 1 ? "tomorrow" : `in ${count(start - today, "day")}`;
  return `${who} ${when}, on ${shortDate(start, true)}.`;
}

/** Where each of the group's plans is today. */
export function ChallengeNow({ title }: { title?: string }) {
  const today = useToday();
  return (
    <Card>
      <CardContent className="space-y-5">
        {title && <h2 className="text-lg font-semibold">{title}</h2>}
        {CHALLENGE_PLANS.map((p) => {
          const c = today === null ? null : currentCycle(p, today);
          const pct = c ? ((today! - c.start + 1) / (c.end - c.start + 1)) * 100 : 0;
          return (
            <div key={p.id} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium">{p.name}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {c ? statusText(c.start, c.end, today!) : "\u00a0"}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
                <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
        <p className="text-sm text-muted-foreground">{today === null ? "\u00a0" : upNext(today)}</p>
      </CardContent>
    </Card>
  );
}

function whenText(start: number, end: number, today: number, ends = true) {
  if (today > end) return "Finished";
  if (today >= start) return ends ? statusText(start, end, today) : `Day ${today - start + 1} of ${end - start + 1}`;
  return start - today === 1 ? "Starts tomorrow" : `Starts in ${count(start - today, "day")}`;
}

const BIBLE_WORDS = CHAPTERS.reduce((n, c) => n + c.w, 0);

/** The group's plans to pick from. Each one opens in the builder, set up. */
export function PlanOptions() {
  const today = useToday();
  const { data: mine } = useReadingPlan();
  return (
    <Card className="overflow-hidden py-0">
      <ul className="divide-y divide-foreground/10">
        {CHALLENGE_PLANS.map((p) => {
          const next = today === null ? null : cycleToJoin(p, today);
          const joined = mine && inGroupPlan(mine) && mine.end >= (today ?? 0) ? cycleByKey(mine.k) : null;
          const isIn = joined?.plan.id === p.id;
          const c = isIn ? joined : next;
          return (
            <li key={p.id}>
              <Link
                href={c ? `/plan#plan=${c.key}` : "/plan"}
                className="group flex items-center gap-4 px-4 py-3 outline-none transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/10"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {p.name}
                    {isIn && <Badge>You&apos;re in this plan</Badge>}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    About {minutesText(BIBLE_WORDS / (p.months * 30.4))} a day
                  </span>
                </span>
                <span className="text-right text-sm">
                  <span className="block">{c ? `${shortDate(c.start)} to ${shortDate(c.end)}` : "\u00a0"}</span>
                  <span className="block text-muted-foreground">{c ? whenText(c.start, c.end, today!, false) : "\u00a0"}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** The whole year at a glance. Each block opens that plan in the builder. */
export function ChallengeYear() {
  const today = useToday();
  const [shift, setShift] = useState(0);
  if (today === null) return <Card className="h-96" />;
  const year = dateOf(today).y + shift;
  const first = dayNumber(year, 0, 1);
  const length = dayNumber(year + 1, 0, 1) - first;

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tabular-nums">{year}</h2>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" aria-label="Previous year" disabled={year <= 2025} onClick={() => setShift(shift - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Next year" disabled={year >= 2098} onClick={() => setShift(shift + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <TooltipProvider delayDuration={150}>
          <div className="space-y-4 lg:space-y-6">
            {CHALLENGE_PLANS.map((p) => (
              <div key={p.id} className="space-y-1.5">
                <p className="text-sm font-medium">{p.name}</p>
                <div className="relative flex gap-1">
                  {p.starts.map((s, i) => {
                    const c = cycle(p, year, i);
                    const now = today >= c.start && today <= c.end;
                    const past = today > c.end;
                    const months = `${MONTHS[s - 1].slice(0, 3)}–${MONTHS[dateOf(c.end).m].slice(0, 3)}`;
                    return (
                      <Tooltip key={c.key}>
                        <TooltipTrigger asChild>
                          <Link
                            href={`/plan#plan=${c.key}`}
                            aria-label={`${p.name} plan, ${shortDate(c.start, true)} to ${shortDate(c.end, true)}`}
                            style={{ flex: `${c.end - c.start + 1} 1 0` }}
                            className={cn(
                              "flex h-9 lg:h-14 min-w-0 items-center justify-center overflow-hidden rounded-md border text-[0.6875rem] sm:text-xs lg:text-sm transition-colors",
                              now
                                ? "border-primary bg-primary text-primary-foreground font-medium"
                                : past
                                  ? "border-transparent bg-foreground/5 text-muted-foreground hover:bg-foreground/10"
                                  : "border-foreground/15 hover:bg-foreground/10"
                            )}
                          >
                            {months}
                          </Link>
                        </TooltipTrigger>
                        <TooltipContent className="space-y-0.5">
                          <p className="font-medium">{p.name} plan</p>
                          <p className="text-muted-foreground">
                            {shortDate(c.start)} to {shortDate(c.end, true)}
                          </p>
                          <p className="text-muted-foreground">{whenText(c.start, c.end, today)}</p>
                          <p className="pt-1.5 font-medium">Click to see what to read each day</p>
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                  {today >= first && today < first + length && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute -inset-y-1 w-0.5 rounded bg-blue-600 dark:bg-blue-500"
                      style={{ left: `${((today - first + 0.5) / length) * 100}%` }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </TooltipProvider>
        <p className="text-sm text-muted-foreground">
          {shift === 0 && "The blue line is today. "}Choose a block to see its daily readings.
        </p>
      </CardContent>
    </Card>
  );
}
