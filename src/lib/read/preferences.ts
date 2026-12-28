import { BibleApps, BibleVersions, type BibleApp, type BibleVersion } from "@/lib/bible/bible-apps";

/** Present when this device keeps its own Bible preferences instead of the
 *  account's. Holds "<app>.<version>"; the translation is TRANSLATION_COOKIE. */
export const DEVICE_COOKIE = "bible_device";

export const isApp = (v: unknown): v is BibleApp => typeof v === "string" && Object.hasOwn(BibleApps, v);
export const isVersion = (v: unknown): v is BibleVersion => typeof v === "string" && Object.hasOwn(BibleVersions, v);

export function parseDevice(cookie: string | undefined): { app: BibleApp; version: BibleVersion } | null {
  const [app, version] = (cookie ?? "").split(".");
  return isApp(app) && isVersion(version) ? { app, version } : null;
}
