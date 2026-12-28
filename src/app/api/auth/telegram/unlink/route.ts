import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { findUserById } from "@/lib/auth/users";
import { getSessionUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  const account = await findUserById(user.id);
  if (account && account.email === null) {
    return NextResponse.json(
      { error: "Telegram is the only way into this account, so it can't be unlinked." },
      { status: 400 }
    );
  }

  try {
    await db.query("delete from telegram_identities where user_id = $1", [
      user.id,
    ]);
    // These were for the account that was linked.
    await db.query("update user_settings set telegram_notify = false, show_telegram = false where user_id = $1", [user.id]);
  } catch (e) {
    console.error("[telegram unlink]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "unlink_failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
