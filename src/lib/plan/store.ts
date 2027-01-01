import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import { planGoals } from "./pace";
import { keepEarly, setChallengePlans, storedConfig, type PlanConfig, type PlanRow } from "./plan";
import { todayIn } from "./status";

/** Reads the group's plans and makes them the ones this process uses. Call it
 *  before parseConfig() or anything else that looks up a plan. */
export async function loadPlans(): Promise<PlanRow[]> {
  const { rows } = await db.query<PlanRow>(
    "select id, name, months, active from challenge_plans order by position, created_at"
  );
  setChallengePlans(rows);
  return rows;
}

/** Saves a checked plan as the current one, and returns it as saved: one that
 *  hasn't begun can be read from today on. `goal` also sets the dates and daily
 *  goal in Settings. */
export async function savePlan(client: PoolClient, userId: string, next: PlanConfig, goal: boolean): Promise<PlanConfig> {
  const { rows } = await client.query<{ config: unknown; timezone: string | null }>(
    `select p.config, s.timezone from users u
     left join reading_plans p on p.user_id = u.id
     left join user_settings s on s.user_id = u.id where u.id = $1`,
    [userId]
  );
  const config = keepEarly(next, storedConfig(rows[0]?.config), todayIn(rows[0]?.timezone ?? null));
  await client.query(
    `insert into reading_plans (user_id, config) values ($1, $2)
     on conflict (user_id) do update set config = excluded.config, updated_at = now()`,
    [userId, JSON.stringify(config)]
  );
  if (!goal) return config;
  const goals = planGoals(config);
  await client.query(
    `insert into user_settings (user_id, daily_verse_count_goal, look_back_date, goal_end_date)
     values ($1, $2, $3, $4)
     on conflict (user_id) do update set
       daily_verse_count_goal = excluded.daily_verse_count_goal,
       look_back_date = excluded.look_back_date,
       goal_end_date = excluded.goal_end_date`,
    [userId, goals.daily_verse_count_goal, goals.look_back_date, goals.goal_end_date]
  );
  return config;
}
