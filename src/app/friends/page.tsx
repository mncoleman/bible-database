import { redirect } from "next/navigation";

/** Friends and groups share one page. */
export default function FriendsPage() {
  redirect("/groups");
}
