import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  SESSION_RENEW_AFTER_SECONDS,
  signSession,
  verifySession,
} from "@/lib/auth/session";

// Pages and routes that work without an account. Each entry matches itself and
// anything below it ("/plan" and "/plan/x", but not "/planning").
const PUBLIC_PATHS = [
  "/login",
  "/signup",
  "/sign-in",
  "/invite",
  "/request-account",
  "/resources",
  "/challenge",
  "/plan",
  "/read",
  "/api/auth",
  "/api/bible",
  "/api/calendar",
  "/api/health",
  "/api/account-requests",
  "/api/reading-preferences",
  "/api/suggestions",
  "/api/telegram/webhook",
];

const isPublicPath = (path: string) =>
  path === "/" ||
  PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

export async function proxy(request: NextRequest) {
  // SameSite cookies still travel between subdomains, so a script on another
  // mncoleman.com site could post here as the signed-in user. Browsers label
  // those requests; Telegram's webhook has its own secret.
  const path = request.nextUrl.pathname;
  if (
    path.startsWith("/api/") &&
    path !== "/api/telegram/webhook" &&
    !["GET", "HEAD"].includes(request.method)
  ) {
    const site = request.headers.get("sec-fetch-site");
    // Older Safari doesn't send that header, so fall back to Origin.
    const from = request.headers.get("origin");
    const sameHost = !from || (URL.canParse(from) && new URL(from).host === request.headers.get("host"));
    if (site ? site !== "same-origin" && site !== "none" : !sameHost) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  if (!session) {
    if (isPublicPath(request.nextUrl.pathname)) return NextResponse.next();

    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    // Back to the page they wanted, once they're in. Next.js adds _rsc itself.
    url.searchParams.delete("_rsc");
    url.search = request.method === "GET" ? `?next=${encodeURIComponent(url.pathname + url.search)}` : "";
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Sliding renewal: re-issue the 30-day token once a day so active users
  // never get logged out (replaces Supabase's refresh-token machinery).
  const response = NextResponse.next();
  const age = Math.floor(Date.now() / 1000) - session.issuedAt;
  if (age > SESSION_RENEW_AFTER_SECONDS) {
    const fresh = await signSession(
      { id: session.id, email: session.email },
      { signedInAt: session.signedInAt }
    );
    response.cookies.set(SESSION_COOKIE, fresh, SESSION_COOKIE_OPTIONS);
  }
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (manifest, icons, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|icon-.*\\.png|apple-icon\\.png|og\\.png|sw\\.js|sw\\.js\\.map|swe-worker-.*\\.js|icon\\.svg|logo-(?:dark|light)\\.svg).*)",
  ],
};
