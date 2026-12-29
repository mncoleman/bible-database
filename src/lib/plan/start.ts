import { CHALLENGE_PLANS, CHAPTERS, WORDS_PER_MINUTE, currentCycle, cycleToJoin, freshConfig, nextCycle, type ChallengePlan, type PlanConfig } from "@/lib/plan/plan";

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

/** The group's round, when it's just begun or about to. Null when joining it
 *  would mean a long wait or a lot to catch up on. */
export function groupRound({ plan }: Pace, today: number): PlanConfig | null {
  const now = currentCycle(plan, today);
  if (today - now.start <= 7) return freshConfig(now);
  const next = nextCycle(now);
  return next.start - today <= 14 ? freshConfig(next) : null;
}

/** The same length, on their own dates. */
export const startToday = ({ plan, days }: Pace, today: number): PlanConfig => ({
  ...freshConfig(cycleToJoin(plan, today)),
  start: today,
  end: today + days - 1,
});
