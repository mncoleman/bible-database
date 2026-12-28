"use client";

import { useUserSettings } from "@/hooks/use-user-settings";
import { getAppReadingUrl, type BibleApp, type BibleVersion } from "@/lib/bible/bible-apps";
import { CHAPTERS, chapterPath } from "@/lib/plan/plan";

/** Opens chapters in the reader's chosen Bible app, or in ours when signed out. */
export function useChapterUrl() {
  const { data: s } = useUserSettings();
  return (x: number) =>
    s
      ? getAppReadingUrl(
          (s.preferred_bible_app as BibleApp) || "BIBLEGATEWAY",
          (s.preferred_bible_version as BibleVersion) || "NASB2020",
          CHAPTERS[x].b + 1,
          CHAPTERS[x].c
        )
      : chapterPath(x);
}
