import { CHALLENGE_PLANS, CHAPTERS, WORDS_PER_MINUTE, cycleToJoin, dateOf, freshConfig, type ChallengePlan, type PlanConfig } from "@/lib/plan/plan";

/** How long someone reads each day, and the plan that comes to. */
export type Pace = { plan: ChallengePlan; days: number; time: string; length: string };

const WORDS = () => CHAPTERS.reduce((n, c) => n + c.w, 0);

/** Every running plan as minutes a day, shortest first. */
export const paces = (): Pace[] =>
  [...CHALLENGE_PLANS]
    .sort((a, b) => b.months - a.months)
    .map((plan) => {
      const days = Math.round((plan.months * 365) / 12);
      const minutes = Math.max(5, Math.round(WORDS() / WORDS_PER_MINUTE / days / 5) * 5);
      const hours = minutes / 60;
      return {
        plan,
        days,
        time: minutes < 60 ? `${minutes} minutes` : `${hours} hour${hours === 1 ? "" : "s"}`,
        length: plan.months === 12 ? "a year" : plan.months === 1 ? "a month" : `${plan.months} months`,
      };
    });

/** The group's own dates. */
export const withGroup = ({ plan }: Pace, today: number): PlanConfig => freshConfig(cycleToJoin(plan, today));

/** The same length, on their own dates. */
export const startToday = ({ plan, days }: Pace, today: number): PlanConfig => ({
  ...freshConfig(cycleToJoin(plan, today)),
  start: today,
  end: today + days - 1,
});

/** About how long a plan takes on each of its reading days. */
export function minutesADay(c: PlanConfig): number {
  const words = CHAPTERS.reduce((n, ch) => n + (c.books.includes(ch.b) ? ch.w : 0), 0);
  let days = 0;
  for (let d = c.start; d <= c.end; d++) if (c.days.includes(dateOf(d).w)) days++;
  return Math.max(1, Math.round(words / Math.max(1, days) / WORDS_PER_MINUTE));
}
