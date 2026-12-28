import { after, NextResponse } from "next/server";
import { findUserByEmail } from "@/lib/auth/users";
import { createLoginLink } from "@/lib/auth/login-links";
import { sendSignInEmail } from "@/lib/email";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const HOUR = 3600_000;

/** Emails a sign-in link. Also the "forgot password" route. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254) {
    return NextResponse.json({ error: "Enter your email address." }, { status: 400 });
  }
  if (!rateLimit(`link-ip:${clientIp(request)}`, 15, HOUR)) {
    return NextResponse.json(
      { error: "Too many tries. Wait an hour and try again." },
      { status: 429 }
    );
  }
  // Runs after the reply, so neither the answer nor its timing says whether
  // the address has an account.
  after(async () => {
    try {
      const user = await findUserByEmail(email);
      if (!user || !rateLimit(`link-user:${user.id}`, 5, HOUR)) return;
      await sendSignInEmail(user.email, await createLoginLink(user.id, 30));
    } catch (e) {
      console.error("[sign-in link] failed", e instanceof Error ? e.message : e);
    }
  });
  return NextResponse.json({ ok: true });
}
