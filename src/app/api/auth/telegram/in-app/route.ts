import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { publicOrigin } from "@/lib/public-origin";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_COOKIE_OPTIONS,
  botId,
  signOauthState,
} from "@/lib/telegram-oidc";

export const dynamic = "force-dynamic";

/** Starts a sign-in from inside Telegram's own browser. The nonce ties the ID
 *  token that comes back to this browser. */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const link = url.searchParams.get("link") === "1";
  const rawNext = url.searchParams.get("next");
  const next = rawNext && /^\/[^/\\]/.test(rawNext) ? rawNext : undefined;

  const user = await getSessionUser();
  const origin = publicOrigin(request);
  if (link && !user) return NextResponse.json({ to: `${origin}/login?error=unauthenticated` });
  // Already signed in: carrying on could make a second, empty account.
  if (!link && user) return NextResponse.json({ to: `${origin}${next ?? "/today"}` });

  const nonce = crypto.randomBytes(24).toString("base64url");
  const signed = await signOauthState({
    codeVerifier: "",
    state: crypto.randomUUID(),
    nonce,
    link,
    linkUserId: link ? user?.id : undefined,
    next,
  });
  const response = NextResponse.json({ clientId: botId(), nonce });
  response.cookies.set(OAUTH_STATE_COOKIE, signed, { ...OAUTH_STATE_COOKIE_OPTIONS, maxAge: 300 });
  return response;
}
