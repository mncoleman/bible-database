"use client";

import { useSyncExternalStore } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useUserSettings } from "@/hooks/use-user-settings";
import { api } from "@/lib/api";
import { DEFAULT_BIBLE_APP, type BibleApp, type BibleVersion } from "@/lib/bible/bible-apps";
import { DEVICE_COOKIE, isApp, isVersion, parseDevice } from "@/lib/read/preferences";
import { getTranslation, TRANSLATION_COOKIE } from "@/lib/read/translations";

const CHANGED = "bible-preferences";
const subscribe = (cb: () => void) => {
  window.addEventListener(CHANGED, cb);
  window.addEventListener("focus", cb);
  return () => {
    window.removeEventListener(CHANGED, cb);
    window.removeEventListener("focus", cb);
  };
};
const cookie = (name: string) =>
  document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1) ?? "";
const useCookie = (name: string) => useSyncExternalStore(subscribe, () => cookie(name), () => "");

export type ReadingPreferences = {
  app: BibleApp;
  version: BibleVersion;
  /** For our own reader. */
  translation: string;
  /** Kept on this device instead of in the account. */
  device: boolean;
};

export const saveReadingPreferences = async (changes: Partial<ReadingPreferences>) => {
  await api("/api/reading-preferences", { method: "POST", body: JSON.stringify(changes) });
  window.dispatchEvent(new Event(CHANGED));
};

/** How chapters open here: this device's own choice, or the account's. */
export function useReadingPreferences(): ReadingPreferences {
  const { data: s } = useUserSettings();
  const device = parseDevice(useCookie(DEVICE_COOKIE));
  const here = getTranslation(useCookie(TRANSLATION_COOKIE))?.id;
  const account = getTranslation(s?.reader_translation ?? undefined)?.id;
  return {
    app: device?.app ?? (isApp(s?.preferred_bible_app) ? s.preferred_bible_app : DEFAULT_BIBLE_APP),
    version: device?.version ?? (isVersion(s?.preferred_bible_version) ? s.preferred_bible_version : "NASB2020"),
    translation: (device ? here : (account ?? here)) ?? "kjv",
    device: !!device,
  };
}

/** The preferences, showing a change right away while it saves. */
export function useEditReadingPreferences() {
  const now = useReadingPreferences();
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: saveReadingPreferences,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["user-settings"] }),
    onError: (e) => toast.error(e.message),
  });
  return { prefs: m.isPending ? { ...now, ...m.variables } : now, save: m.mutate, busy: m.isPending };
}
