"use client";

import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useProbablySignedIn } from "@/hooks/use-me";
import type { UserSettings } from "@/lib/types";
import { planGoals } from "@/lib/plan/pace";
import { planId, samePlan, type PlanConfig } from "@/lib/plan/plan";

const KEY = ["reading-plan"];
const QUEUE = ["plan-schedule"];

/** The plan saved to the account. Not fetched when signed out. */
export function useReadingPlan() {
  const signedIn = useProbablySignedIn();
  return useQuery({
    queryKey: KEY,
    queryFn: async () => (await api<{ config: PlanConfig | null }>("/api/plan")).config,
    enabled: signedIn,
  });
}

export function useSaveReadingPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { config: PlanConfig; setGoal?: boolean }) => {
      await settle(qc);
      // The plan this one replaces, so a stale page can't overwrite a newer one.
      const now = qc.getQueryData<PlanConfig | null>(KEY);
      return api<{ config: PlanConfig }>("/api/plan", { method: "PUT", body: JSON.stringify({ ...body, ...(now !== undefined && { was: planId(now) }) }) });
    },
    onError: () => void qc.invalidateQueries({ queryKey: KEY }),
    onSuccess: ({ config }, { setGoal }) => {
      qc.setQueryData(KEY, config);
      void qc.invalidateQueries({ queryKey: QUEUE });
      if (setGoal) qc.invalidateQueries({ queryKey: ["user-settings"] });
    },
  });
}

const PAUSE_MS = 700;

// Shared by every page that uses it, so coming back to one can't start a second
// line of saves.
/** One at a time, so an earlier save can't land after a later one. */
let queue: Promise<void> = Promise.resolve();
/** Where this round of changes started, and what's waiting to be sent. */
let round: { before: PlanConfig; next: PlanConfig; timer: ReturnType<typeof setTimeout> } | null = null;

/** Whether Settings still has the dates and goal this plan gave it. If not,
 *  they set their own, and those stay. */
function goalsFollow(qc: QueryClient, plan: PlanConfig) {
  const settings = qc.getQueryData<UserSettings | null>(["user-settings"]);
  const g = planGoals(plan);
  return (
    !!settings &&
    settings.goal_end_date === g.goal_end_date &&
    settings.look_back_date === g.look_back_date &&
    settings.daily_verse_count_goal === g.daily_verse_count_goal
  );
}

function send(qc: QueryClient, before: PlanConfig, next: PlanConfig, undoable: boolean) {
  const undo = () => {
    if (round) clearTimeout(round.timer);
    round = null;
    qc.setQueryData(KEY, before);
    send(qc, next, before, false);
  };
  queue = queue.then(async () => {
    const setGoal = goalsFollow(qc, before);
    try {
      const { config } = await api<{ config: PlanConfig }>("/api/plan", { method: "PUT", body: JSON.stringify({ config: next, setGoal, was: planId(before) }), keepalive: true });
      // As saved, unless it has been changed again since.
      if (!round && samePlan(qc.getQueryData<PlanConfig | null>(KEY), next)) qc.setQueryData(KEY, config);
      if (setGoal) await qc.invalidateQueries({ queryKey: ["user-settings"] });
      toast.success(undoable ? "Plan saved" : "Change undone", {
        id: "plan-saved",
        duration: undoable ? 6000 : 2500,
        action: undoable ? { label: "Undo", onClick: undo } : undefined,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Your plan could not be saved.", { id: "plan-saved", duration: 8000 });
      // Back to what the account really has.
      if (!round) await qc.invalidateQueries({ queryKey: KEY });
    }
  });
}

function flush(qc: QueryClient) {
  const r = round;
  if (!r) return;
  clearTimeout(r.timer);
  round = null;
  if (!samePlan(r.before, r.next)) send(qc, r.before, r.next, true);
}

/** Sends what's waiting. Anything else that writes the plan waits for this, or
 *  an older change could land on top of it. */
function settle(qc: QueryClient) {
  flush(qc);
  return queue;
}

/** Saves changes to the plan someone already follows, shortly after the last
 *  one, with an Undo. The page shows them at once. */
export function useAutoSavePlan() {
  const qc = useQueryClient();

  // Leaving the page mustn't lose the last change.
  useEffect(() => {
    const hidden = () => document.visibilityState === "hidden" && flush(qc);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      flush(qc);
    };
  }, [qc]);

  return useCallback(
    (current: PlanConfig, next: PlanConfig) => {
      const before = round?.before ?? current;
      if (round) clearTimeout(round.timer);
      void qc.cancelQueries({ queryKey: KEY });
      qc.setQueryData(KEY, next);
      round = { before, next, timer: setTimeout(() => flush(qc), PAUSE_MS) };
    },
    [qc]
  );
}

export function useRemoveReadingPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await settle(qc);
      return api<{ config: PlanConfig | null }>("/api/plan", { method: "DELETE" });
    },
    // The next one lined up, if any, takes its place.
    onSuccess: ({ config }) => {
      qc.setQueryData(KEY, config ?? null);
      void qc.invalidateQueries({ queryKey: QUEUE });
      void qc.invalidateQueries({ queryKey: ["user-settings"] });
    },
  });
}

/** At midnight a scheduled plan may take over, also for a page left open. */
export function useFreshPlan(today: number | null) {
  const qc = useQueryClient();
  const seen = useRef(today);
  useEffect(() => {
    if (seen.current !== null && seen.current !== today) {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: QUEUE });
    }
    seen.current = today;
  }, [today, qc]);
}

/** The plans lined up after the current one, soonest first. */
export function usePlanSchedule() {
  const qc = useQueryClient();
  const signedIn = useProbablySignedIn();
  const { data: queue = [] } = useQuery({
    queryKey: QUEUE,
    queryFn: async () => (await api<{ queue: PlanConfig[] }>("/api/plan/schedule")).queue,
    enabled: signedIn,
  });
  const change = useMutation({
    mutationFn: (body: { add: PlanConfig } | { remove: number }) =>
      api<{ queue: PlanConfig[] }>("/api/plan/schedule", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (r) => qc.setQueryData(QUEUE, r.queue),
    onError: (e) => toast.error(e.message),
  });
  return { queue, change: change.mutate, busy: change.isPending };
}
