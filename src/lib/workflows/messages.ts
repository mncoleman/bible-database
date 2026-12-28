import {
  CHALLENGE_PLANS,
  MONTHS,
  currentCycle,
  dateOf,
  fromIso,
  shortDate,
} from "@/lib/plan/plan";
import type { AdventConfig } from "./types";

/** Wall-clock date and time in a time zone, whatever the server is set to. */
export function zonedNow(timezone: string, at = new Date()): { day: number; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value])
  );
  return {
    day: fromIso(`${parts.year}-${parts.month}-${parts.day}`)!,
    minutes: +parts.hour * 60 + +parts.minute,
  };
}

/** Telegram ignores bold in poll answers, so this swaps in the bold letters and
 *  digits Unicode has. Anything else stays as it is. */
export const boldText = (text: string) =>
  text.replace(/[A-Za-z0-9]/g, (c) => {
    const from = c >= "a" ? ["a", 0x1d5ee] as const : c >= "A" ? ["A", 0x1d5d4] as const : ["0", 0x1d7ec] as const;
    return String.fromCodePoint(from[1] + c.charCodeAt(0) - from[0].charCodeAt(0));
  });

/** The monthly poll. Call loadPlans() first. */
export function pollMessage(day: number): { question: string; options: string[] } {
  const previous = MONTHS[(dateOf(day).m + 11) % 12];
  return {
    question: `Plan Status - End of ${previous}`,
    options: CHALLENGE_PLANS.map((p) => {
      const c = currentCycle(p, day);
      const status = c.start === day ? "Starts Today" : "IN PROGRESS";
      return `${boldText(p.name)} - ${status} - Ends ${shortDate(c.end)}`;
    }),
  };
}

export type AdventMessage =
  | { text: string; day: number; total: number }
  | { text: null; reason: string };

export function adventMessage(c: AdventConfig, today: number): AdventMessage {
  const start = fromIso(c.start_date);
  if (start === null) return { text: null, reason: "No start date is set." };
  const plans = c.plans.filter((p) => p.send && p.readings.length);
  const total = Math.max(0, ...plans.map((p) => p.readings.length));
  if (!total) return { text: null, reason: "There are no readings to send." };
  const day = today - start + 1;
  if (day < 1) return { text: null, reason: `The readings start on ${shortDate(start, true)}.` };
  if (day > total) {
    return { text: null, reason: `The readings ended on ${shortDate(start + total - 1, true)}.` };
  }
  const lines = plans.flatMap((p) => {
    const r = p.readings[day - 1];
    if (!r?.refs) return [];
    return [`${p.name} Plan: ${r.refs}${c.show_titles && r.title ? ` (${r.title})` : ""}`];
  });
  if (!lines.length) return { text: null, reason: `Day ${day} has no reading.` };
  return {
    text: `Good morning! Today is day ${day} of ${total} and the reading is as follows:\n\n${lines.join("\n\n")}\n\nHave a blessed day!`,
    day,
    total,
  };
}
