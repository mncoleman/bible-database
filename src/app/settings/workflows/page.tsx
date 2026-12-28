import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin";
import { listWorkflows } from "./actions";
import { WorkflowsClient } from "./workflows-client";

export const metadata: Metadata = { title: "Workflows" };
export const dynamic = "force-dynamic";

export default async function WorkflowsPage() {
  await requireAdmin();
  return (
    <WorkflowsClient
      workflows={await listWorkflows()}
      schedulerOn={process.env.WORKFLOWS_ENABLED === "1"}
    />
  );
}
