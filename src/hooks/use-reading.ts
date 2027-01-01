"use client";

import { useMemo } from "react";
import { useLogEntries } from "@/hooks/use-log-entries";
import { usePlanMarks } from "@/hooks/use-plan-marks";
import { useReadingPlan } from "@/hooks/use-reading-plan";
import { useToday } from "@/hooks/use-today";
import { useUserSettings } from "@/hooks/use-user-settings";
import { standingOf } from "@/lib/plan/status";
import { buildPlan, defaultConfig, fromIso, isDayRead, openEarly, readChapters, toIso, type PlanConfig } from "@/lib/plan/plan";

const NOTHING: ReadonlySet<number> = new Set();

/** What's read, what's next and how to mark it, with or without a plan. */
export function useReading(enabled = true) {
  const today = useToday();
  const { data: saved, isPending: planPending } = useReadingPlan();
  const { data: settings, isPending: settingsPending } = useUserSettings();
  const from = settings?.look_back_date ?? null;

  const { data: entries } = useLogEntries(enabled);
  // Chosen ahead of time, it can be read from today on.
  const plan = useMemo(() => (saved && today !== null ? openEarly(saved, today) : saved), [saved, today]);

  // Without a plan, everything since their start date counts. Ending far past
  // the group's dates is what keeps this from being taken for a group plan.
  const config = useMemo((): PlanConfig | null => {
    if (today === null) return null;
    if (plan) return plan;
    const start = fromIso(from) ?? 0;
    // Saving a plan moves the start date to the plan's, which may be ahead.
    return { ...defaultConfig(today), start: start > today ? 0 : start, end: today + 3650 };
  }, [plan, from, today]);

  const marks = usePlanMarks(config, today, enabled);
  const built = useMemo(() => (plan ? buildPlan(plan) : null), [plan]);
  const day = useMemo(() => {
    if (!plan || !built || today === null) return null;
    if (today >= plan.start) return built.days.find((d) => d.d >= today) ?? null;
    // Before the start, each day brings the first reading not finished by yesterday.
    const now = toIso(today);
    const before = readChapters(plan, (entries ?? []).filter((e) => e.date < now));
    return built.days.find((d) => !d.ch.every((x) => before.has(x))) ?? built.days.at(-1) ?? null;
  }, [plan, built, today, entries]);
  const next = built && day ? (built.days[built.days.indexOf(day) + 1] ?? null) : null;
  const chapters = useMemo(() => (day ? [...new Set([...day.ch, ...day.extra])] : []), [day]);

  const running = !!plan && today !== null && today <= plan.end;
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
    /** A plan that isn't over, also when they're reading before it starts. */
    running,
    /** What counts toward the running plan. Empty without one: You and the
     *  Bible pages show the plan, not everything someone ever read. */
    progress: running ? marks.read : NOTHING,
    /** The plan's own dates are still ahead. */
    early: !!plan && today !== null && today < plan.start,
    /** Today's reading, or the next one to do. */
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
