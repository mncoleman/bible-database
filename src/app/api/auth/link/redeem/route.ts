import { NextResponse } from "next/server";
import { redeemLoginToken } from "@/lib/auth/login-links";
import { touchLastSignIn } from "@/lib/auth/users";
import { SESSION_COOKIE, SESSION_COOKIE_OPTIONS, signSession } from "@/lib/auth/session";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!rateLimit(`redeem:${clientIp(request)}`, 30, 3600_000)) {
    return NextResponse.json({ error: "Too many tries. Wait an hour and try again." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token : "";
  const user = /^[\w-]{40,50}$/.test(token) ? await redeemLoginToken(token) : null;
  if (!user) {
    return NextResponse.json(
      { error: "This link has expired or was already used." },
      { status: 400 }
    );
  }
  await touchLastSignIn(user.id);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await signSession(user, { viaLink: true }), SESSION_COOKIE_OPTIONS);
  return response;
}
