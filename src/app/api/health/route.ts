import { existsSync } from "fs";

export const dynamic = "force-dynamic";

/** Caddy asks this every second. scripts/deploy.sh creates the file just before
 *  it replaces this copy, so visitors have moved to the other one by then. */
export function GET() {
  const leaving = existsSync("/tmp/leaving");
  return new Response(leaving ? "leaving" : "ok", {
    status: leaving ? 503 : 200,
    headers: { "Cache-Control": "no-store" },
  });
}
