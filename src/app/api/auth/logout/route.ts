import { NextResponse } from "next/server";
import { endSessions, getSessionUser } from "@/lib/auth/server";
import { SESSION_COOKIE } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { everywhere?: unknown } | null;
  if (body?.everywhere === true) {
    const user = await getSessionUser();
    if (user) await endSessions(user.id);
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
