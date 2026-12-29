import { isAdminEmail, requireAdmin } from "@/lib/admin";
import { listInvites, listPendingRequests, listUsers } from "./actions";
import { UsersPageClient } from "./users-page-client";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const me = await requireAdmin();
  const [users, invites, requests] = await Promise.all([
    listUsers(),
    listInvites(),
    listPendingRequests(),
  ]);
  return (
    <UsersPageClient users={users} invites={invites} requests={requests} iAmOwner={isAdminEmail(me.email)} />
  );
}
