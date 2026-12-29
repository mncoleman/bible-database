import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import * as store from "@/lib/social/store";

export const dynamic = "force-dynamic";

// Other people's progress must never sit in a browser or proxy cache.
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const user = await getSessionUser();
  // The bell is on every page, so it asks for much less.
  if (user && new URL(request.url).searchParams.has("notices")) return json(await store.getNotices(user.id));
  const social = user && (await store.getSocial(user.id));
  return social ? json(social) : json({ error: "unauthenticated" }, 401);
}

const HOUR = 3600_000;
const LIMITS = new Map<string, [max: number, ms: number]>(Object.entries({
  search: [60, HOUR],
  people: [600, HOUR],
  request: [20, 24 * HOUR],
  "friend-link": [30, 24 * HOUR],
  preview: [60, HOUR],
  "check-username": [300, HOUR],
  accept: [30, HOUR],
  "create-group": [10, 24 * HOUR],
}));

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return json({ error: "unauthenticated" }, 401);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = typeof body?.action === "string" ? body.action : "";
  const [max, ms] = LIMITS.get(action) ?? [200, HOUR];
  if (!body || !rateLimit(`social-${LIMITS.has(action) ? action : "other"}:${user.id}`, max, ms)) {
    return body ? json({ error: "That's a lot at once. Please try again later." }, 429) : json({ error: "Invalid request" }, 400);
  }
  const id = (key: "user" | "group") => {
    const v = body[key];
    if (typeof v !== "string" || !UUID.test(v)) throw new store.SocialError("Invalid request");
    return v.toLowerCase();
  };
  const me = user.id;
  const isAdmin = isAdminEmail(user.email);

  try {
    const { rows } = await db.query("select 1 from users where id = $1", [me]);
    if (!rows[0]) return json({ error: "unauthenticated" }, 401);
    if (action === "profile") {
      await store.saveProfile(me, { name: body.name, username: body.username, findable: body.findable, showTelegram: body.showTelegram });
      return json({ ok: true });
    }
    if (action === "check-username") return json(await store.checkUsername(me, body.username));
    if (action === "preview") return json(await store.previewInvite(me, body.invite));

    if (action === "seen") {
      await store.markSeen(me, body.newest);
      return json({ ok: true });
    }

    await store.requireProfile(me);
    switch (action) {
      case "search":
        return json(await store.search(me, body.q));
      case "visibility":
        await store.setVisibility(me, body.public);
        break;
      case "people":
        return json(await store.people(me, body.q, body.skip));
      case "request":
        await store.requestFriend(me, id("user"));
        break;
      case "answer":
        await store.answerFriend(me, id("user"), body.accept === true);
        break;
      case "remove-friend":
        await store.removeFriend(me, id("user"));
        break;
      case "friend-link":
        return json({ token: await store.makeFriendLink(me) });
      case "cancel-links":
        await store.cancelFriendLinks(me);
        break;
      case "accept":
        return json({ next: await store.acceptInvite(me, body.invite) });
      case "join-challenge":
        return json({ id: await store.joinChallenge(me) });
      case "create-group":
        return json({ id: await store.createGroup(me, body.name) });
      case "rename-group":
        await store.renameGroup(me, id("group"), body.name);
        break;
      case "reset-link":
        await store.resetGroupLink(me, id("group"));
        break;
      case "delete-group":
        await store.deleteGroup(me, id("group"));
        break;
      case "leave-group":
        await store.leaveGroup(me, id("group"));
        break;
      case "remove-member":
        await store.removeMember(me, id("group"), id("user"), isAdmin);
        break;
      default:
        return json({ error: "Invalid request" }, 400);
    }
    return json({ ok: true });
  } catch (e) {
    if (e instanceof store.SocialError) return json({ error: e.message }, e.status);
    console.error("[social]", action, e instanceof Error ? e.message : e);
    return json({ error: "That didn't save. Please try again." }, 500);
  }
}
