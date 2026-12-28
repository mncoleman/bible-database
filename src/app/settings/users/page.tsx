import { requireAdmin } from "@/lib/admin";
import { listInvites, listPendingRequests, listUsers } from "./actions";
import { UsersPageClient } from "./users-page-client";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  await requireAdmin();
  const [users, invites, requests] = await Promise.all([
    listUsers(),
    listInvites(),
    listPendingRequests(),
  ]);
  return (
    <UsersPageClient
      key={`${users.length}-${requests.length}`}
      initialUsers={users}
      initialInvites={invites}
      requests={requests}
    />
  );
}
