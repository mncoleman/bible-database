import type { Metadata } from "next";
import { GroupView } from "@/components/social/group-view";

export const metadata: Metadata = { title: "Group" };

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  return <GroupView id={(await params).id} />;
}
