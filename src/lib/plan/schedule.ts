import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import { planGoals } from "./pace";
import { countsFrom, parseConfig, storedConfig, type PlanConfig } from "./plan";
import { todayIn } from "./status";
import { loadPlans, savePlan } from "./store";

export const SCHEDULED_MAX = 10;

/** Checks what's stored. Soonest first. */
export const parseQueue = (v: unknown): PlanConfig[] =>
  (Array.isArray(v) ? v : [])
    .map(parseConfig)
    .filter((c) => c !== null)
    .sort((a, b) => a.start - b.start);

type Row = {
  config: unknown;
  queue: unknown;
  timezone: string | null;
  goal: number | null;
  look_back_date: string | null;
  goal_end_date: string | null;
};

/** Whether Settings still has what this plan put there. If not, they set their
 *  own dates and goal, and those stay. */
function goalsFollow(r: Row, plan: PlanConfig | null) {
  // Nothing to compare with, so what they have stays.
  if (!plan) return false;
  const g = planGoals(plan);
  return r.goal === g.daily_verse_count_goal && r.look_back_date === g.look_back_date && r.goal_end_date === g.goal_end_date;
}

async function locked<T>(userId: string, work: (client: PoolClient, r: Row | null) => Promise<T>): Promise<T> {
  await loadPlans();
  const client = await db.connect();
  try {
    await client.query("begin");
    const { rows } = await client.query<Row>(
      `select p.config, p.queue, s.timezone, s.daily_verse_count_goal as goal, s.look_back_date, s.goal_end_date
       from reading_plans p left join user_settings s on s.user_id = p.user_id where p.user_id = $1 for update of p`,
      [userId]
    );
    const result = await work(client, rows[0] ?? null);
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

const saveQueue = (client: PoolClient, userId: string, queue: PlanConfig[]) =>
  client.query("update reading_plans set queue = $2 where user_id = $1", [userId, JSON.stringify(queue)]);

/** Moves on to the next plan once its start date has come, or as soon as the
 *  current one is over, so it can be begun early. Also opens a plan saved
 *  before that was possible. */
export async function startDuePlan(userId: string) {
  // Mostly nothing is due, and then there is no need for the lock.
  const { rows } = await db.query<{ config: unknown; queue: unknown; timezone: string | null }>(
    `select p.config, p.queue, s.timezone
     from reading_plans p left join user_settings s on s.user_id = p.user_id where p.user_id = $1`,
    [userId]
  );
  if (!rows[0]) return;
  await loadPlans();
  if (!nextStep(rows[0])) return;
  await locked(userId, async (client, r) => {
    const step = r && nextStep(r);
    if (!step) return;
    await savePlan(client, userId, step.plan, goalsFollow(r, storedConfig(r.config)));
    if (step.queue) await saveQueue(client, userId, step.queue);
  });
}

function nextStep(r: Pick<Row, "config" | "queue" | "timezone">): { plan: PlanConfig; queue?: PlanConfig[] } | null {
  const today = todayIn(r.timezone);
  const now = storedConfig(r.config);
  const queue = parseQueue(r.queue);
  // Away for a long time, several may have come and gone.
  const due = queue.findLast((c) => c.start <= today) ?? (now && today > now.end ? queue[0] : undefined);
  if (due) return { plan: due, queue: queue.filter((c) => c.start > due.start) };
  return now && today < countsFrom(now) ? { plan: now } : null;
}

/** For friends, reminders and everything else that reads plans on the server. */
export async function startDuePlans() {
  const { rows } = await db.query<{ user_id: string }>("select user_id from reading_plans where queue <> '[]'");
  for (const r of rows) {
    await startDuePlan(r.user_id).catch((e) => console.error("[plan schedule]", e instanceof Error ? e.message : e));
  }
}

export async function getQueue(userId: string): Promise<PlanConfig[]> {
  await loadPlans();
  const { rows } = await db.query<{ queue: unknown }>("select queue from reading_plans where user_id = $1", [userId]);
  return parseQueue(rows[0]?.queue);
}

/** Returns what's lined up afterwards, or why it can't be. */
export async function schedulePlan(userId: string, plan: PlanConfig): Promise<PlanConfig[] | { error: string }> {
  return locked(userId, async (client, r) => {
    if (!r) return { error: "Choose a plan first, then line up the next one." };
    const queue = parseQueue(r.queue);
    if (plan.start <= todayIn(r.timezone)) return { error: "Choose dates that start after today." };
    if (storedConfig(r.config)?.start === plan.start || queue.some((c) => c.start === plan.start)) {
      return { error: "Another of your plans already starts that day." };
    }
    if (queue.length >= SCHEDULED_MAX) return { error: `You can line up ${SCHEDULED_MAX} plans.` };
    const next = [...queue, { ...plan, rb: null }].sort((a, b) => a.start - b.start);
    await saveQueue(client, userId, next);
    return next;
  });
}

export async function unschedulePlan(userId: string, start: number): Promise<PlanConfig[]> {
  return locked(userId, async (client, r) => {
    const next = parseQueue(r?.queue).filter((c) => c.start !== start);
    if (r) await saveQueue(client, userId, next);
    return next;
  });
}

/** Stops the plan they're on. The next one lined up takes its place. */
export async function stopPlan(userId: string): Promise<PlanConfig | null> {
  return locked(userId, async (client, r) => {
    const [next, ...rest] = parseQueue(r?.queue);
    if (!r || !next) {
      await client.query("delete from reading_plans where user_id = $1", [userId]);
      return null;
    }
    const saved = await savePlan(client, userId, next, goalsFollow(r, storedConfig(r.config)));
    await saveQueue(client, userId, rest);
    return saved;
  });
}
