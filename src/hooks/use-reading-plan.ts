"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useProbablySignedIn } from "@/hooks/use-me";
import type { PlanConfig } from "@/lib/plan/plan";

const KEY = ["reading-plan"];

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
    mutationFn: (body: { config: PlanConfig; setGoal?: boolean }) =>
      api<{ config: PlanConfig }>("/api/plan", { method: "PUT", body: JSON.stringify(body) }),
    onSuccess: ({ config }, { setGoal }) => {
      qc.setQueryData(KEY, config);
      if (setGoal) qc.invalidateQueries({ queryKey: ["user-settings"] });
    },
  });
}

export function useRemoveReadingPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api("/api/plan", { method: "DELETE" }),
    onSuccess: () => qc.setQueryData(KEY, null),
  });
}
