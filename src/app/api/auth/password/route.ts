import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { endSessions, getSession } from "@/lib/auth/server";
import { findUserById } from "@/lib/auth/users";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  signSession,
  type VerifiedSession,
} from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

async function load() {
  const session = await getSession();
  const user = session && (await findUserById(session.id));
  return user ? { user, session } : null;
}

// Coming in through an emailed link proves inbox access, so for half an hour
// that session (and no other) can replace a forgotten password.
const needsCurrent = (u: { password_hash: string | null }, s: VerifiedSession) =>
  u.password_hash !== null && !(s.viaLink && s.signedInAt > Date.now() / 1000 - 30 * 60);

export async function GET() {
  const found = await load();
  if (!found) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const { user, session } = found;
  return NextResponse.json({
    // Passwords go with an email address, which Telegram accounts don't have.
    available: user.email !== null,
    hasPassword: user.password_hash !== null,
    needsCurrent: needsCurrent(user, session),
  });
}

export async function POST(request: Request) {
  const found = await load();
  if (!found) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const { user, session } = found;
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
  if (needsCurrent(user, session)) {
    const current = typeof body?.current === "string" ? body.current : "";
    if (!(await verifyPassword(current, user.password_hash!))) {
      return NextResponse.json({ error: "Your current password isn't right." }, { status: 400 });
    }
  }
  await db.query("update users set password_hash = $1 where id = $2", [
    await hashPassword(password),
    user.id,
  ]);
  // Anyone else signed in with the old password is out; this device stays in.
  await endSessions(user.id);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(
    SESSION_COOKIE,
    await signSession({ id: user.id, email: user.email }),
    SESSION_COOKIE_OPTIONS
  );
  return response;
}
