import type { Metadata } from "next";
import { ChallengeYear } from "@/components/challenge-status";
import { PlanRounds } from "@/components/social/plan-rounds";
import { JoinButton } from "@/components/join-button";

export const metadata: Metadata = {
  title: "Challenge status",
  description: "Where each plan in The Bible Reading Challenge is today.",
};

export default function ChallengePage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Challenge status</h1>
        <JoinButton variant="outline" />
      </div>
      {/* The year gets the room; today's status sits beside it, or above it on a phone. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <aside className="lg:order-2">
          <PlanRounds />
        </aside>
        {/* A year across is too tight for a phone. Each plan opens to its dates instead. */}
        <div className="max-lg:hidden">
          <ChallengeYear />
        </div>
      </div>
    </div>
  );
}
