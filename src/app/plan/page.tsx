import type { Metadata } from "next";
import { PlanBuilder } from "@/components/plan/plan-builder";

export const metadata: Metadata = {
  title: "Reading plan",
  description: "Build a Bible reading plan with your own dates, books and pace.",
};

export default function PlanPage() {
  return <PlanBuilder />;
}
