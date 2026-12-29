/* Which page the reader was opened from, so its back button returns there however
   many chapters were read since. Kept for the tab, because it has to survive a
   reload. */
const KEY = "reader-from";

const NAMES: [RegExp, string][] = [
  [/^\/today/, "Today"],
  [/^\/plan\/days/, "Every day"],
  [/^\/plan/, "Plan"],
  [/^\/calendar/, "Calendar"],
  [/^\/checklist/, "Checklist"],
  [/^\/groups/, "Friends"],
  [/^\/metrics/, "You"],
  [/^\/books$/, "Bible"],
];

/** Called on every page but the reader. */
export function rememberPage(path: string) {
  try {
    sessionStorage.setItem(KEY, path);
  } catch {}
}

/** A string, so it's the same value on every render. "" when opened directly. */
export function pageBefore(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export const pageName = (path: string) => NAMES.find(([at]) => at.test(path.split("?")[0]))?.[1];
