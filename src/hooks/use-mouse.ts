"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(hover: hover) and (pointer: fine)";
const subscribe = (changed: () => void) => {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", changed);
  return () => mq.removeEventListener("change", changed);
};

/** A computer with a mouse or trackpad. Phones and tablets keep their own date,
 *  menu and color pickers, which work better by touch. */
export const useMouse = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
