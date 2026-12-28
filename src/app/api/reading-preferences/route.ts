import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { DEFAULT_BIBLE_APP } from "@/lib/bible/bible-apps";
import { db } from "@/lib/db";
import { DEVICE_COOKIE, isApp, isVersion, parseDevice } from "@/lib/read/preferences";
import { getTranslation, TRANSLATION_COOKIE } from "@/lib/read/translations";

export const dynamic = "force-dynamic";

// Set here rather than in the page: Safari forgets a page's own after 7 days.
// Readable by the page, and nothing in them is private.
const COOKIE = {
  path: "/",
  maxAge: 400 * 24 * 3600,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};

/** Saves how chapters open, to this device or to the account. Works signed out,
 *  where it always means this device. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { app, version, translation, device } = body ?? {};
  if (
    !body ||
    (app !== undefined && !isApp(app)) ||
    (version !== undefined && !isVersion(version)) ||
    (translation !== undefined && !(typeof translation === "string" && getTranslation(translation)))
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const user = await getSessionUser();
  const saved = parseDevice((await cookies()).get(DEVICE_COOKIE)?.value);
  const onDevice = typeof device === "boolean" ? device : !!saved;

  const response = NextResponse.json({ ok: true });
  if (translation) response.cookies.set(TRANSLATION_COOKIE, translation as string, COOKIE);
  if (onDevice) {
    const value = `${app ?? saved?.app ?? DEFAULT_BIBLE_APP}.${version ?? saved?.version ?? "NASB2020"}`;
    response.cookies.set(DEVICE_COOKIE, value, COOKIE);
    return response;
  }
  if (device === false) response.cookies.set(DEVICE_COOKIE, "", { ...COOKIE, maxAge: 0 });
  if (user && (app || version || translation)) {
    await db.query(
      `insert into user_settings (user_id, preferred_bible_app, preferred_bible_version, reader_translation)
       values ($1, coalesce($2, 'BIBLETRACKER'), coalesce($3, 'NASB2020'), $4)
       on conflict (user_id) do update set
         preferred_bible_app = coalesce($2, user_settings.preferred_bible_app),
         preferred_bible_version = coalesce($3, user_settings.preferred_bible_version),
         reader_translation = coalesce($4, user_settings.reader_translation)`,
      [user.id, app ?? null, version ?? null, translation ?? null]
    );
  }
  return response;
}
