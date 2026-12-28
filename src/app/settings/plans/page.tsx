import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin";
import { listPlans } from "./actions";
import { PlansClient } from "./plans-client";

export const metadata: Metadata = { title: "Plans" };
export const dynamic = "force-dynamic";

export default async function PlansPage() {
  await requireAdmin();
  return <PlansClient plans={await listPlans()} />;
}
