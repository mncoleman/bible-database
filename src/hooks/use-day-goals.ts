"use client";

import { useMemo } from "react";
import { useReadingPlan } from "@/hooks/use-reading-plan";
import { useUserSettings } from "@/hooks/use-user-settings";
import { dayVerses } from "@/lib/plan/pace";
import { buildPlan, fromIso } from "@/lib/plan/plan";

/** How many verses to read on a day: what the plan sets for it, or the daily
 *  goal from Settings when the plan has nothing (or there isn't one). */
export function useDayGoals() {
  const { data: settings } = useUserSettings();
  const { data: plan } = useReadingPlan();
  const usual = settings?.daily_verse_count_goal ?? 86;
  return useMemo(() => {
    const days = plan ? buildPlan(plan).days : [];
    const byDay = new Map(days.map((d) => [d.d, dayVerses(d)]));
    return {
      usual,
      on: (iso: string) => byDay.get(fromIso(iso) ?? -1) || usual,
      /** The reading Today shows: today's, or the next one coming up. */
      current: (today: string) => {
        const from = fromIso(today) ?? 0;
        const day = days.find((d) => d.d >= from);
        return (day && dayVerses(day)) || usual;
      },
    };
  }, [plan, usual]);
}
