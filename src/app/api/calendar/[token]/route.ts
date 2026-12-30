import { db } from "@/lib/db";
import { toIcs } from "@/lib/plan/export";
import { buildPlan, parseConfig } from "@/lib/plan/plan";
import { parseQueue } from "@/lib/plan/schedule";
import { loadPlans } from "@/lib/plan/store";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Someone's plan, for their calendar app to read again and again. The address
 *  is the key: calendar apps can't sign in. It holds the plan and nothing else. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = /^([\w-]{32})\.ics$/.exec((await params).token)?.[1];
  if (!token) return new Response("Not found", { status: 404 });
  if (!rateLimit(`calendar:${token}`, 60, 3600_000)) return new Response("Too many requests", { status: 429 });
  const { rows } = await db.query<{ config: unknown; queue: unknown }>(
    `select p.config, p.queue from calendar_feeds f left join reading_plans p on p.user_id = f.user_id where f.token = $1`,
    [token]
  );
  if (!rows[0]) return new Response("Not found", { status: 404 });
  await loadPlans();
  const config = parseConfig(rows[0].config);
  // After catching up, the plan only holds the days still to come. Past ones
  // stay in the calendar as they were.
  const from = config?.rb?.from;
  const past = config && from !== undefined ? buildPlan({ ...config, rb: null }).days.filter((d) => d.d < from) : [];
  // Plans lined up follow, each from its start date.
  const queue = parseQueue(rows[0].queue);
  const until = (i: number) => queue[i]?.start ?? Infinity;
  const days = [
    ...(config ? [...past, ...buildPlan(config).days] : []).filter((d) => d.d < until(0)),
    ...queue.flatMap((c, i) => buildPlan(c).days.filter((d) => d.d < until(i + 1))),
  ];
  return new Response(toIcs(config?.k ?? "", { days, all: [] }, true), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}
