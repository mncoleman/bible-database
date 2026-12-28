import type { Metadata } from "next";
import { ChallengeNow, ChallengeYear } from "@/components/challenge-status";
import { JoinButton } from "@/components/join-button";

export const metadata: Metadata = {
  title: "Challenge status",
  description: "Where each plan in The Bible Reading Challenge is today.",
};

export default function ChallengePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Challenge status</h1>
        <JoinButton variant="outline" />
      </div>
      <ChallengeNow />
      <ChallengeYear />
    </div>
  );
}
