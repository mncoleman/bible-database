"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { PLAN_LENGTHS, type PlanRow } from "@/lib/plan/plan";

export type PlanView = PlanRow & { people: number };
type Result = { ok: boolean; message: string };

/** A Telegram poll takes 2 to 10 answers. */
const MIN_ACTIVE = 2;
const MAX_ACTIVE = 10;
const MAX_PLANS = 40;

const cleanName = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const nameProblem = (name: string) =>
  !name ? "Give the plan a name." : name.length > 30 ? "Keep the name to 30 characters." : null;

export async function listPlans(): Promise<PlanView[]> {
  await requireAdmin();
  const { rows } = await db.query<PlanView>(
    `select p.id, p.name, p.months, p.active,
            (select count(*)::int from reading_plans r where split_part(r.config->>'k', '-', 1) = p.id) as people
     from challenge_plans p order by p.position, p.created_at`
  );
  return rows;
}

/** One change at a time, so two quick clicks can't leave too few or too many
 *  plans. Return a message to stop, or nothing when it is done. */
async function change(
  done: string,
  run: (q: (sql: string, values?: unknown[]) => Promise<{ rows: PlanRow[]; rowCount: number | null }>) => Promise<string | void>
): Promise<Result> {
  await requireAdmin();
  const client = await db.connect();
  try {
    await client.query("begin");
    await client.query("lock table challenge_plans in share row exclusive mode");
    const problem = await run((sql, values) => client.query<PlanRow>(sql, values));
    await client.query(problem ? "rollback" : "commit");
    if (problem) return { ok: false, message: problem };
  } catch (e) {
    await client.query("rollback").catch(() => {});
    if ((e as { code?: string }).code === "23505") return { ok: false, message: "Another plan has that name." };
    console.error("[plans] change failed", e instanceof Error ? e.message : e);
    return { ok: false, message: "That could not be saved." };
  } finally {
    client.release();
  }
  revalidatePath("/", "layout");
  return { ok: true, message: done };
}

const ALL = "select id, name, months, active from challenge_plans order by position, created_at";

export async function addPlan(rawName: string, months: number): Promise<Result> {
  const name = cleanName(rawName);
  return change("Plan added", async (q) => {
    const problem = nameProblem(name);
    if (problem) return problem;
    if (!PLAN_LENGTHS.includes(months)) return "Choose a length from the list.";
    const { rows } = await q(ALL);
    if (rows.length >= MAX_PLANS) return "There are too many plans.";
    if (rows.filter((p) => p.active).length >= MAX_ACTIVE) return `A poll can show ${MAX_ACTIVE} plans. Turn one off first.`;
    await q(
      `insert into challenge_plans (id, name, months, position)
       values ($1, $2, $3, (select coalesce(max(position), 0) + 1 from challenge_plans))`,
      [`p${randomBytes(4).toString("hex")}`, name, months]
    );
  });
}

export async function renamePlan(id: string, rawName: string): Promise<Result> {
  const name = cleanName(rawName);
  return change("Saved", async (q) => {
    const problem = nameProblem(name);
    if (problem) return problem;
    const { rowCount } = await q("update challenge_plans set name = $2 where id = $1", [id, name]);
    if (!rowCount) return "That plan is gone. Reload the page.";
  });
}

export async function setPlanActive(id: string, active: boolean): Promise<Result> {
  return change(active ? "Turned on" : "Turned off", async (q) => {
    const { rows } = await q(ALL);
    const plan = rows.find((p) => p.id === id);
    if (!plan) return "That plan is gone. Reload the page.";
    const after = rows.filter((p) => (p.id === id ? active : p.active)).length;
    if (after < MIN_ACTIVE) return `Keep at least ${MIN_ACTIVE} plans on. A poll needs ${MIN_ACTIVE} answers.`;
    if (after > MAX_ACTIVE) return `A poll can show ${MAX_ACTIVE} plans. Turn one off first.`;
    await q("update challenge_plans set active = $2 where id = $1", [id, active]);
  });
}

export async function movePlan(id: string, by: -1 | 1): Promise<Result> {
  return change("Moved", async (q) => {
    const { rows } = await q(ALL);
    const from = rows.findIndex((p) => p.id === id);
    const to = from + (by === 1 ? 1 : -1);
    if (from < 0 || !rows[to]) return "It can't move further.";
    const ids = rows.map((p) => p.id);
    [ids[from], ids[to]] = [ids[to], ids[from]];
    await q(
      "update challenge_plans p set position = o.n from unnest($1::text[]) with ordinality as o(id, n) where p.id = o.id",
      [ids]
    );
  });
}
