"use client";

import { useSyncExternalStore } from "react";
import { localToday } from "@/lib/plan/plan";

const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 60_000);
  document.addEventListener("visibilitychange", cb);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", cb);
  };
};

/** Today as a day number in the viewer's time zone. Null while rendering on
 *  the server, whose clock and zone aren't the viewer's. */
export const useToday = (): number | null =>
  useSyncExternalStore<number | null>(subscribe, localToday, () => null);
