import "server-only";
import { db } from "@/lib/db";
import { setChallengePlans, type PlanRow } from "./plan";

/** Reads the group's plans and makes them the ones this process uses. Call it
 *  before parseConfig() or anything else that looks up a plan. */
export async function loadPlans(): Promise<PlanRow[]> {
  const { rows } = await db.query<PlanRow>(
    "select id, name, months, active from challenge_plans order by position, created_at"
  );
  setChallengePlans(rows);
  return rows;
}
