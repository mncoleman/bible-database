import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/server";
import { findUserById } from "@/lib/auth/users";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { usedLinkRecently } from "@/lib/auth/login-links";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

async function load() {
  const session = await getSessionUser();
  return session ? findUserById(session.id) : null;
}

const needsCurrent = async (u: { id: string; password_hash: string | null }) =>
  u.password_hash !== null && !(await usedLinkRecently(u.id));

export async function GET() {
  const user = await load();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  return NextResponse.json({
    // Passwords go with an email address, which Telegram accounts don't have.
    available: user.email !== null,
    hasPassword: user.password_hash !== null,
    needsCurrent: await needsCurrent(user),
  });
}

export async function POST(request: Request) {
  const user = await load();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  if (user.email === null) {
    return NextResponse.json({ error: "This account signs in with Telegram." }, { status: 400 });
  }
  if (!rateLimit(`password:${user.id}`, 10, 3600_000)) {
    return NextResponse.json({ error: "Too many tries. Wait an hour and try again." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as {
    current?: unknown;
    password?: unknown;
  } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  // bcrypt only reads the first 72 bytes.
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    return NextResponse.json({ error: "Use 8 to 72 characters." }, { status: 400 });
  }
  if (await needsCurrent(user)) {
    const current = typeof body?.current === "string" ? body.current : "";
    if (!(await verifyPassword(current, user.password_hash!))) {
      return NextResponse.json({ error: "Your current password isn't right." }, { status: 400 });
    }
  }
  await db.query("update users set password_hash = $1 where id = $2", [
    await hashPassword(password),
    user.id,
  ]);
  return NextResponse.json({ ok: true });
}
