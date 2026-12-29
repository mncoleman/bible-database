"use client";

import { useMemo } from "react";
import { usePlanMarks } from "@/hooks/use-plan-marks";
import { useReadingPlan } from "@/hooks/use-reading-plan";
import { useToday } from "@/hooks/use-today";
import { useUserSettings } from "@/hooks/use-user-settings";
import { standingOf } from "@/lib/plan/status";
import { buildPlan, countsFrom, defaultConfig, fromIso, isDayRead, type PlanConfig } from "@/lib/plan/plan";

const NOTHING: ReadonlySet<number> = new Set();

/** What's read, what's next and how to mark it, with or without a plan. */
export function useReading(enabled = true) {
  const today = useToday();
  const { data: plan, isPending: planPending } = useReadingPlan();
  const { data: settings, isPending: settingsPending } = useUserSettings();
  const from = settings?.look_back_date ?? null;

  // Joined ahead of time. Until it starts, reading goes on as if without it.
  const waiting = !!plan && today !== null && today < countsFrom(plan);

  // Without a plan, everything since their start date counts. Ending far past
  // the group's dates is what keeps this from being taken for a group plan.
  const config = useMemo((): PlanConfig | null => {
    if (today === null) return null;
    if (plan && !waiting) return plan;
    const start = fromIso(from) ?? 0;
    // Saving a plan moves the start date to the plan's, which may be ahead.
    return { ...defaultConfig(today), start: start > today ? 0 : start, end: today + 3650 };
  }, [plan, waiting, from, today]);

  const marks = usePlanMarks(config, today, enabled);
  const built = useMemo(() => (plan ? buildPlan(plan) : null), [plan]);
  const day = built && today !== null ? (built.days.find((d) => d.d >= today) ?? null) : null;
  const next = built && day ? (built.days[built.days.indexOf(day) + 1] ?? null) : null;
  const chapters = useMemo(() => (day && !waiting ? [...new Set([...day.ch, ...day.extra])] : []), [day, waiting]);

  const running = !!plan && !waiting && today !== null && today <= plan.end;
  const missed =
    built && today !== null
      ? built.days.filter((d) => d.d < today).flatMap((d) => d.ch).filter((x) => !marks.read.has(x)).length
      : 0;
  const behind = !!plan && today !== null && missed > 0 && standingOf(plan, marks.read, today).behind > 0;

  return {
    ...marks,
    today,
    plan: plan ?? null,
    built,
    /** A plan that has started and isn't over. */
    running,
    /** What counts toward the running plan. Empty without one: You and the
     *  Bible pages show the plan, not everything someone ever read. */
    progress: running ? marks.read : NOTHING,
    /** Has a plan that starts later. */
    waiting,
    /** Today's reading, or the next one coming up. */
    day,
    next,
    chapters,
    done: !!day && isDayRead(day, marks.read) && chapters.every((x) => marks.read.has(x)),
    over: !!plan && today !== null && today > plan.end,
    /** Chapters to catch up on. Zero for someone who has read enough in their own order. */
    behind: behind ? missed : 0,
    loading: today === null || (enabled && (marks.isLoading || planPending || settingsPending)),
  };
}
