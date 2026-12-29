import type { Metadata } from "next";
import { PlanPage as Plan } from "@/components/plan/plan-page";

export const metadata: Metadata = {
  title: "Reading plan",
  description: "Build a Bible reading plan with your own dates, books and pace.",
};

export default function PlanPage() {
  return <Plan />;
}
