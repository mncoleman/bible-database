import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth/server";
import { getGroup } from "@/lib/social/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = { "Cache-Control": "private, no-store" };
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401, headers });
  const { id } = await params;
  const group = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ? await getGroup(user.id, id, isAdminEmail(user.email)) : null;
  // Not being a member looks the same as the group not existing.
  return group
    ? NextResponse.json(group, { headers })
    : NextResponse.json({ error: "You're not in this group." }, { status: 404, headers });
}
