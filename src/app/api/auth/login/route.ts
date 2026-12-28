import { NextResponse } from "next/server";
import { findUserByEmail, touchLastSignIn } from "@/lib/auth/users";
import { verifyPassword } from "@/lib/auth/password";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import {
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  signSession,
} from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required" },
      { status: 400 }
    );
  }

  // Per account too, or many addresses together could keep guessing. Emailed
  // links and Telegram still work while this is in effect.
  if (
    !rateLimit(`login:${clientIp(request)}`, 20, 15 * 60_000) ||
    !rateLimit(`login-user:${email.toLowerCase().slice(0, 254)}`, 10, 15 * 60_000)
  ) {
    return NextResponse.json(
      { error: "Too many tries. Wait 15 minutes and try again." },
      { status: 429 }
    );
  }

  const user = await findUserByEmail(email);
  // Verify against a dummy hash when the user doesn't exist so response
  // timing doesn't reveal which emails have accounts.
  const hash =
    user?.password_hash ??
    "$2a$10$CwTycUXWue0Thq9StjUM0uJ8oQCkO/9dY0mVLPlbXK2tqUvyfGmLu";
  const valid = await verifyPassword(password, hash);

  // An account without a password must never match the dummy hash.
  if (!user || !user.password_hash || !valid) {
    return NextResponse.json(
      { error: "That email and password don't match an account." },
      { status: 401 }
    );
  }

  await touchLastSignIn(user.id);
  const token = await signSession({ id: user.id, email: user.email ?? "" });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, token, SESSION_COOKIE_OPTIONS);
  return response;
}
