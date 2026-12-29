"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useMe } from "@/hooks/use-me";
import type { GroupDetail, Notice, PeoplePage, Social } from "@/lib/social/types";

const KEY = "social";

export function useSocial() {
  const { data: me } = useMe();
  return useQuery({
    queryKey: [KEY],
    queryFn: () => api<Social>("/api/social"),
    enabled: !!me,
    staleTime: 60_000,
  });
}

export function useNotices() {
  const { data: me } = useMe();
  return useQuery({
    queryKey: [KEY, "notices"],
    queryFn: () => api<Notice[]>("/api/social?notices"),
    enabled: !!me,
    staleTime: 60_000,
    // Coming back to the app looks for anything new.
    refetchOnWindowFocus: true,
  });
}

/** Marks everything up to `newest` as seen. */
export function useMarkSeen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (newest: string) => socialCall("seen", { newest }),
    onSettled: () => qc.invalidateQueries({ queryKey: [KEY, "notices"] }),
  }).mutate;
}

export function useGroup(id: string) {
  return useQuery({
    queryKey: [KEY, "group", id],
    queryFn: () => api<GroupDetail>(`/api/social/groups/${id}`),
    staleTime: 60_000,
    retry: false,
  });
}

export const socialCall = <T,>(action: string, body: Record<string, unknown> = {}) =>
  api<T>("/api/social", { method: "POST", body: JSON.stringify({ action, ...body }) });

/** Everyone who chose to be listed. `q` narrows it by name or username. */
export function usePeople(q: string) {
  return useInfiniteQuery({
    queryKey: [KEY, "people", q],
    queryFn: ({ pageParam }) => socialCall<PeoplePage>("people", { q, skip: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.next,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/** Runs an action, says so if it fails, and refreshes everything social. */
export function useSocialAction() {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: ({ action, body }: { action: string; body?: Record<string, unknown> }) =>
      socialCall<Record<string, string>>(action, body),
    onError: (e) => toast.error(e.message),
    onSettled: () => {
      // A new name changes the initials in the header.
      void qc.invalidateQueries({ queryKey: ["me"] });
      return qc.invalidateQueries({ queryKey: [KEY] });
    },
  });
  return {
    busy: m.isPending,
    /** Resolves to null when it failed. */
    run: (action: string, body?: Record<string, unknown>) => m.mutateAsync({ action, body }).catch(() => null),
  };
}

/** Joins the challenge group, says so, and opens it. */
export function useJoinChallenge() {
  const { run, busy } = useSocialAction();
  const router = useRouter();
  const [joined, setJoined] = useState(false);
  return {
    // Stays busy until the group opens, so a second tap can't join again.
    busy: busy || joined,
    /** Resolves to false when it failed. */
    join: async (name: string) => {
      const g = await run("join-challenge");
      if (!g) return false;
      setJoined(true);
      toast.success(`You joined ${name}`);
      router.push(`/groups/${g.id}`);
      return true;
    },
  };
}
