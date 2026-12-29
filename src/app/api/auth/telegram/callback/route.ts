import { NextResponse } from "next/server";
import {
  chatUserId,
  exchangeTelegramCode,
  verifyOauthState,
  verifyTelegramIdToken,
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_COOKIE_OPTIONS,
  type OauthStateData,
  type TelegramIdTokenPayload,
} from "@/lib/telegram-oidc";
import { db } from "@/lib/db";
import { fillName, keepSignInId, signInWithTelegram } from "@/lib/auth/telegram-members";
import { findUserById } from "@/lib/auth/users";
import {
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  signSession,
} from "@/lib/auth/session";
import { moveSocial } from "@/lib/social/store";
import { cleanText } from "@/lib/public-forms";
import { publicOrigin } from "@/lib/public-origin";

export const dynamic = "force-dynamic";

function fail(origin: string, error: string) {
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error)}`);
}

function readStateCookie(request: Request) {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${OAUTH_STATE_COOKIE}=`))
    ?.slice(OAUTH_STATE_COOKIE.length + 1);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = publicOrigin(request);

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) return fail(origin, "missing_params");

  const stateCookie = readStateCookie(request);
  if (!stateCookie) return fail(origin, "expired_state");

  const oauthData = await verifyOauthState(stateCookie);
  if (!oauthData || oauthData.nonce || oauthData.state !== state) {
    return fail(origin, "invalid_state");
  }

  const redirectUri =
    process.env.TELEGRAM_OIDC_REDIRECT_URI ?? `${origin}/api/auth/telegram/callback`;

  const tokens = await exchangeTelegramCode({
    code,
    codeVerifier: oauthData.codeVerifier,
    redirectUri,
  });
  if (!tokens) return fail(origin, "token_exchange_failed");

  const payload = await verifyTelegramIdToken(tokens.id_token);
  if (!payload) return fail(origin, "invalid_id_token");
  return finish(origin, oauthData, payload);
}

/** From inside Telegram's own browser (`src/lib/telegram-in-app.ts`), which hands
 *  the page an ID token instead of a code. */
export async function POST(request: Request) {
  const origin = publicOrigin(request);
  const answer = async () => {
    const stateCookie = readStateCookie(request);
    const oauthData = stateCookie ? await verifyOauthState(stateCookie) : null;
    if (!oauthData?.nonce) return fail(origin, "expired_state");
    const token = (await request.formData().catch(() => null))?.get("id_token");
    const payload = typeof token === "string" ? await verifyTelegramIdToken(token) : null;
    if (!payload || payload.nonce !== oauthData.nonce) return fail(origin, "invalid_id_token");
    return finish(origin, oauthData, payload);
  };
  const { headers } = await answer();
  // 303 turns the form post into a normal page load.
  const response = new NextResponse(null, { status: 303, headers });
  // One try per nonce in this browser.
  response.cookies.set(OAUTH_STATE_COOKIE, "", { ...OAUTH_STATE_COOKIE_OPTIONS, maxAge: 0 });
  return response;
}

async function finish(origin: string, oauthData: OauthStateData, payload: TelegramIdTokenPayload) {
  // Treat sub as an opaque string — Telegram subs can exceed JS safe integer
  // and even Postgres bigint ranges, so don't coerce to number.
  const telegramId = typeof payload.sub === "string" ? payload.sub : String(payload.sub ?? "");
  if (!telegramId) return fail(origin, "invalid_id_token");
  const realId = chatUserId(payload);
  const name = cleanText(payload.name ?? payload.first_name, 80);
  const username = payload.username ?? payload.preferred_username ?? null;

  if (realId) await keepSignInId(telegramId, realId);

  // ---- LINK MODE ----
  // User id was resolved and baked into the signed state at /start time. We
  // don't re-read session cookies here because they aren't reliably present
  // on the cross-site return from oauth.telegram.org.
  if (oauthData.link) {
    const userId = oauthData.linkUserId;
    if (!userId) return fail(origin, "unauthenticated");

    // Already linked: this only confirms who they are in the group chat.
    const { rowCount: same } = await db.query(
      "update telegram_identities set chat_user_id = coalesce($3, chat_user_id), telegram_username = coalesce($4, telegram_username) where user_id = $1 and telegram_id = $2",
      [userId, telegramId, realId, username]
    );
    if (same) {
      await fillName(userId, name);
      return NextResponse.redirect(`${origin}${oauthData.next ?? "/settings"}`);
    }

    // An account that only has Telegram can't swap it for another person's.
    const account = await findUserById(userId);
    if (!account?.email) return NextResponse.redirect(`${origin}/settings`);

    // Someone may have tapped "Continue with Telegram" before linking, which
    // made a second account. If nothing was logged in it, drop it and link here.
    // Its friends and groups move over.
    const client = await db.connect();
    try {
      await client.query("begin");
      const { rows: spare } = await client.query<{ id: string }>(
        `select u.id from users u join telegram_identities t on t.user_id = u.id
         where t.telegram_id = $1 and u.id <> $2 and u.email is null
           and not exists (select 1 from log_entries l where l.user_id = u.id)
         for update of u`,
        [telegramId, userId]
      );
      if (spare[0]) {
        await moveSocial(client, spare[0].id, userId);
        await client.query("delete from users where id = $1", [spare[0].id]);
      }
      await client.query("commit");
    } catch (e) {
      await client.query("rollback");
      console.error("[telegram-link] merge failed", e instanceof Error ? e.message : e);
      return fail(origin, "link_failed");
    } finally {
      client.release();
    }

    const { rows: existing } = await db.query<{ user_id: string }>(
      "select user_id from telegram_identities where telegram_id = $1",
      [telegramId]
    );
    if (existing[0] && existing[0].user_id !== userId) {
      return NextResponse.redirect(
        `${origin}/settings?error=telegram_already_linked_to_other_account`
      );
    }

    try {
      await db.query(
        `insert into telegram_identities
           (user_id, telegram_id, telegram_username, first_name, last_name, photo_url, chat_user_id)
         values ($1, $2, $3, $4, $5, $6, $7)
         on conflict (user_id) do update set
           telegram_id = excluded.telegram_id,
           telegram_username = excluded.telegram_username,
           first_name = excluded.first_name,
           last_name = excluded.last_name,
           photo_url = excluded.photo_url,
           chat_user_id = excluded.chat_user_id`,
        [
          userId,
          telegramId,
          username,
          payload.first_name ?? "",
          payload.last_name ?? null,
          payload.photo_url ?? null,
          realId,
        ]
      );
      await fillName(userId, name);
    } catch (e) {
      console.error("[telegram-link] upsert failed", {
        userId,
        telegramId,
        message: e instanceof Error ? e.message : String(e),
      });
      return fail(origin, "link_failed");
    }

    return NextResponse.redirect(`${origin}${oauthData.next ?? "/settings"}`);
  }

  // ---- SIGN-IN MODE ----
  const result = await signInWithTelegram({ telegramId, chatUserId: realId, username, name });
  if ("error" in result) return fail(origin, result.error);
  const { user, isNew } = result;
  const sessionToken = await signSession({ id: user.id, email: user.email ?? "" });

  // A first sign-in goes straight to the guided start, unless they were on
  // their way somewhere, such as an invite.
  const next = oauthData.next && oauthData.next !== "/today" ? oauthData.next : isNew ? "/start" : "/today";
  const response = NextResponse.redirect(`${origin}${next}`);
  response.cookies.set(SESSION_COOKIE, sessionToken, SESSION_COOKIE_OPTIONS);
  // Clear the state cookie — it's already been consumed.
  response.cookies.set(OAUTH_STATE_COOKIE, "", { ...OAUTH_STATE_COOKIE_OPTIONS, maxAge: 0 });
  return response;
}
