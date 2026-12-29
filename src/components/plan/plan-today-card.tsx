"use client";

import Link from "next/link";
import { useMemo } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DayCardBody } from "@/components/plan/day-card";
import { useChapterUrl } from "@/hooks/use-chapter-url";
import { usePlanMarks } from "@/hooks/use-plan-marks";
import { useReadingPlan, useSaveReadingPlan } from "@/hooks/use-reading-plan";
import { useToday } from "@/hooks/use-today";
import { standingOf } from "@/lib/plan/status";
import { buildPlan, count, isCustomized, isDayRead, planTitle, readingStyle, rebalance, shortDate } from "@/lib/plan/plan";

/** Today's reading from the saved plan. Shows nothing without one. */
export function PlanTodayCard() {
  const today = useToday();
  const { data: config } = useReadingPlan();
  const save = useSaveReadingPlan();
  const chapterUrl = useChapterUrl();
  const { read, toggle, toggleChapter, busy, isLoading } = usePlanMarks(config ?? null, today);
  const plan = useMemo(() => (config ? buildPlan(config) : null), [config]);
  if (!config || !plan || today === null || isLoading) return null;

  const over = today > config.end;
  const i = plan.days.findIndex((d) => d.d >= today);
  const day = plan.days[i];
  const behind = plan.days
    .filter((d) => d.d < today && !isDayRead(d, read))
    .reduce((n, d) => n + d.ch.filter((x) => !read.has(x)).length, 0);

  const catchUp = () => {
    const next = rebalance(config, read, today);
    if (!next) return toast.error("There are no reading days left. Move the finish date later.");
    save.mutate({ config: next }, { onError: (e) => toast.error(e.message) });
  };

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{planTitle(config)}</h2>
            {isCustomized(config) && <p className="text-sm text-muted-foreground">{readingStyle(config)}</p>}
          </div>
          <Button asChild variant="ghost" size="sm" className="relative z-10">
            <Link href="/plan">See the plan</Link>
          </Button>
        </div>
        {over || !day ? (
          <p className="text-sm text-muted-foreground">
            This plan finished on {shortDate(config.end, true)}. Choose your next one on the Plan page.
          </p>
        ) : (
          <DayCardBody
            day={day}
            today={today}
            detail={`Reading day ${i + 1} of ${plan.days.length}`}
            read={read}
            busy={busy}
            chapterUrl={chapterUrl}
            onToggle={() => toggle(day)}
            onToggleChapter={toggleChapter}
          />
        )}
        {behind > 0 && !over && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-sm">
            <span>
              {standingOf(config, read, today).behind
                ? `You have ${count(behind, "chapter")} to catch up on.`
                : "You've read enough to be on track, in your own order."}
            </span>
            <Button variant="outline" size="sm" className="relative z-10" onClick={catchUp} disabled={save.isPending}>
              {standingOf(config, read, today).behind ? "Spread them over the days left" : "Rearrange what's left"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
