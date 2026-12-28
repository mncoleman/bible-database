"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { USERNAME } from "@/lib/social/username";

/** Whether a username is free, looked up shortly after typing stops. */
export function useUsernameCheck(username: string, current: string | null) {
  const [settled, setSettled] = useState(username);
  useEffect(() => {
    const t = setTimeout(() => setSettled(username), 350);
    return () => clearTimeout(t);
  }, [username]);

  const needed = USERNAME.test(username) && username !== current;
  const { data, isError } = useQuery({
    queryKey: ["username-check", settled],
    queryFn: () =>
      api<{ free: boolean; suggestion: string }>("/api/social", {
        method: "POST",
        body: JSON.stringify({ action: "check-username", username: settled }),
      }),
    enabled: needed && settled === username,
    staleTime: 10_000,
    gcTime: 60_000,
    retry: false,
  });
  if (!needed) return { state: username === current ? "yours" : "invalid" } as const;
  if (settled !== username) return { state: "checking" } as const;
  // Saving checks again, so a failed lookup doesn't block anyone.
  if (isError) return { state: "unknown" } as const;
  if (!data) return { state: "checking" } as const;
  return data.free ? ({ state: "free" } as const) : ({ state: "taken", suggestion: data.suggestion } as const);
}
