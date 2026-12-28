"use client";

import { useQuery } from "@tanstack/react-query";

export type Me = { id: string; email: string; isAdmin: boolean };

/** The signed-in user, null when signed out, undefined while unknown. */
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async (): Promise<Me | null> => {
      const res = await fetch("/api/me");
      if (res.status === 401) return null;
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      return res.json();
    },
    staleTime: 5 * 60_000,
  });
}
