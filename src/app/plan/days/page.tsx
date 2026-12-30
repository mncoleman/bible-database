import type { Metadata } from "next";
import { PlanBuilder } from "@/components/plan/plan-builder";

export const metadata: Metadata = { title: "Every day of the plan" };

/** Every day as a list or calendar, with each option on one page. */
export default function PlanDaysPage() {
  return <PlanBuilder />;
}
