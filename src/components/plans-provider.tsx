"use client";

import { setChallengePlans, type PlanRow } from "@/lib/plan/plan";

/** Hands the plans from the database to the plan code, before any page below
 *  renders. Null means they couldn't be read, so the built-in ones stay. */
export function PlansProvider({ plans, children }: { plans: PlanRow[] | null; children: React.ReactNode }) {
  if (plans) setChallengePlans(plans);
  return children;
}
