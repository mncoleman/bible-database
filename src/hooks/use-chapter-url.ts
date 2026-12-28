"use client";

import { useUserSettings } from "@/hooks/use-user-settings";
import { useReadingPreferences } from "@/hooks/use-reading-preferences";
import { getAppReadingUrl } from "@/lib/bible/bible-apps";
import { CHAPTERS, chapterPath } from "@/lib/plan/plan";

/** Opens chapters in the reader's chosen Bible app, or in ours when signed out. */
export function useChapterUrl() {
  const { data: s } = useUserSettings();
  const { app, version } = useReadingPreferences();
  return (x: number) =>
    s
      ? getAppReadingUrl(
          app,
          version,
          CHAPTERS[x].b + 1,
          CHAPTERS[x].c
        )
      : chapterPath(x);
}
