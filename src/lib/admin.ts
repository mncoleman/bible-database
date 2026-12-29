import { cache } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/server";
import { db } from "@/lib/db";

/** The owner: always an admin, and the only one who can make others. */
export const ADMIN_EMAIL =
  process.env.ADMIN_EMAIL || "mncoleman003@gmail.com";

export function isAdminEmail(email: string | null | undefined) {
  return !!email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

/** Read from the database every time, so taking it away works at once. Asked
 *  this way, it also works before the column is added. */
const madeAdmin = cache(async (id: string): Promise<boolean> => {
  const { rows } = await db.query<{ yes: boolean | null }>("select (to_jsonb(u) ->> 'is_admin')::boolean as yes from users u where id = $1", [id]);
  return rows[0]?.yes === true;
});

/** The owner, or someone the owner made an admin. */
export const isAdmin = async (user: { id: string; email: string | null }) => isAdminEmail(user.email) || (await madeAdmin(user.id));

/** Whether an admin may act on this person. Other admins are the owner's to manage. */
export async function mayManage(me: { id: string; email: string | null }, id: string): Promise<boolean> {
  if (isAdminEmail(me.email)) return true;
  if (!(await isAdmin(me))) return false;
  const { rows } = await db.query<{ id: string; email: string | null }>("select id, email from users where id = $1", [id]);
  return !!rows[0] && !(await isAdmin(rows[0]));
}

export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!(await isAdmin(user))) redirect("/today");
  return user;
}

export async function requireOwner() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isAdminEmail(user.email)) redirect("/today");
  return user;
}
