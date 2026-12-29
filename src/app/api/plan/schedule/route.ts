import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { buildPlan, parseConfig } from "@/lib/plan/plan";
import { getQueue, schedulePlan, unschedulePlan } from "@/lib/plan/schedule";
import { loadPlans } from "@/lib/plan/store";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The plans lined up after the current one. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail("unauthenticated", 401);
  return NextResponse.json({ queue: await getQueue(user.id) });
}

/** `add` lines up a plan, `remove` takes out the one starting that day. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("unauthenticated", 401);
  if (!rateLimit(`plan-schedule:${user.id}`, 100, 3600_000)) return fail("That's a lot at once. Please try again later.", 429);
  const body = (await request.json().catch(() => null)) as { add?: unknown; remove?: unknown } | null;
  if (Number.isInteger(body?.remove)) return NextResponse.json({ queue: await unschedulePlan(user.id, body!.remove as number) });
  await loadPlans();
  const plan = parseConfig(body?.add);
  if (!plan) return fail("That plan isn't valid.", 400);
  if (!buildPlan({ ...plan, rb: null }).days.length) return fail("That plan has no reading days.", 400);
  const result = await schedulePlan(user.id, plan);
  return "error" in result ? fail(result.error, 400) : NextResponse.json({ queue: result });
}
