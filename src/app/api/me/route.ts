import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { getSessionUser } from "@/lib/auth/server";
import { isAdminEmail } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    const response = NextResponse.json({ error: "unauthenticated" }, { status: 401 });
    // An ended session would otherwise keep opening pages that can't load. Only
    // if one was sent: a slow answer must not wipe a sign-in that just finished.
    if (request.cookies.has(SESSION_COOKIE)) response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  }
  return NextResponse.json({
    id: user.id,
    email: user.email,
    isAdmin: isAdminEmail(user.email),
  });
}
