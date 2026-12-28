"use client";

import { useSyncExternalStore } from "react";
import { localToday, toIso } from "@/lib/plan/plan";

const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 60_000);
  document.addEventListener("visibilitychange", cb);
  window.addEventListener("focus", cb);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", cb);
    window.removeEventListener("focus", cb);
  };
};

/** Today as a day number in the viewer's time zone. Null while rendering on
 *  the server, whose clock and zone aren't the viewer's. */
export const useToday = (): number | null =>
  useSyncExternalStore<number | null>(subscribe, localToday, () => null);

/** The same as yyyy-mm-dd. Moves on by itself at midnight, for a page left open. */
export const useTodayString = () => toIso(useToday() ?? localToday());
