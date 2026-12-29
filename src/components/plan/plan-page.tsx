"use client";

import { PlanBuilder } from "@/components/plan/plan-builder";
import { SimplePlan } from "@/components/plan/simple-plan";
import { useMe } from "@/hooks/use-me";

/** Visitors without an account still build and share a plan with the full builder. */
export function PlanPage() {
  const { data: me } = useMe();
  return me ? <SimplePlan /> : <PlanBuilder />;
}
