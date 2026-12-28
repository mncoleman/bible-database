"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GroupRow } from "@/components/social/group-row";
import { SocialPage } from "@/components/social/social-page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useJoinChallenge, useSocialAction } from "@/hooks/use-social";
import type { Social } from "@/lib/social/types";

export default function GroupsPage() {
  return (
    <Suspense>
      <GroupsLoader />
    </Suspense>
  );
}

function GroupsLoader() {
  const joining = useSearchParams().get("join") === "challenge";
  return (
    <SocialPage title="Groups" joining={joining}>
      {(data) => <Groups data={data} />}
    </SocialPage>
  );
}

function Groups({ data }: { data: Social }) {
  const { run, busy } = useSocialAction();
  const { join, busy: joining } = useJoinChallenge();
  const router = useRouter();
  const [name, setName] = useState("");
  const { challenge } = data;

  return (
    <>
      {challenge && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{challenge.name}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Join to see how everyone in the challenge is doing. They&apos;ll see your progress too.
              You don&apos;t need Telegram.
            </p>
            <Button
              className="relative z-10"
              disabled={joining}
              onClick={() => join(challenge.name)}
            >
              Join the group
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your groups</CardTitle>
        </CardHeader>
        <CardContent>
          {data.groups.length > 0 ? (
            <ul className="divide-y">
              {data.groups.map((g) => (
                <GroupRow key={g.id} group={g} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">You&apos;re not in a group yet.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Start a group</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const g = await run("create-group", { name });
              if (g) router.push(`/groups/${g.id}`);
            }}
          >
            <Label htmlFor="group-name">Group name</Label>
            <div className="relative z-10 flex gap-2">
              <Input
                id="group-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={60}
              />
              <Button type="submit" disabled={busy}>
                Create
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
