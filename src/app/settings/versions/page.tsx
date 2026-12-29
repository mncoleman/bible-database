import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin";
import { VersionsClient } from "./versions-client";

export const metadata: Metadata = { title: "Versions" };
export const dynamic = "force-dynamic";

export default async function VersionsPage() {
  await requireAdmin();
  return <VersionsClient />;
}
