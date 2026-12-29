"use client";

import { useUserSettings } from "@/hooks/use-user-settings";

/** Teo's version: a home page people arrange themselves, and titles without
 *  explanations. Everyone starts on the simple one and can switch in Settings. */
export const useTeo = () => useUserSettings().data?.teo_view === true;
