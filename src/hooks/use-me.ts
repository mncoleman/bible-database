"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";

export type Me = { id: string; email: string; name: string; hasTelegram: boolean; isAdmin: boolean };

const noStore = () => () => {};
function wasSignedIn() {
  try {
    return localStorage.getItem("last-account") !== null;
  } catch {
    return false;
  }
}

/** False only when nobody is signed in. Someone who was signed in here last
 *  time probably still is, so their data can load without waiting to be sure. */
export function useProbablySignedIn() {
  const { data: me } = useMe();
  const before = useSyncExternalStore(noStore, wasSignedIn, () => false);
  return me === undefined ? before : me !== null;
}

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
