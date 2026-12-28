"use client";

import { useState } from "react";
import { ProfileForm } from "@/components/social/profile-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useJoinChallenge, useSocial } from "@/hooks/use-social";
import type { Social } from "@/lib/social/types";

export const WHAT_THEY_SEE =
  "your name and username, your plan, how much you've read, whether you're on track, and the last day you read";

/** Friends and Groups both need a name others will see before anything else.
 *  With `joining`, saving that name also joins the challenge group. */
export function SocialPage({
  title,
  joining = false,
  children,
}: {
  title: string;
  joining?: boolean;
  children: (data: Social) => React.ReactNode;
}) {
  const { data, error, refetch } = useSocial();
  const { join, busy } = useJoinChallenge();
  // Set from the moment the form is sent, so it stays up until the join is done
  // instead of giving way to the page behind it as soon as the name is saved.
  const [held, setHeld] = useState<Social["challenge"]>(null);
  const group = held ?? (joining ? data?.challenge : null);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      {data ? (
        data.profile.name && !held ? (
          children(data)
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{group ? `Join ${group.name}` : "Read with other people"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {group
                  ? "Choose the name the group will see. "
                  : "Add friends and join groups to see how each other's reading is going. "}
                Friends and people in your groups can see {WHAT_THEY_SEE}. Nobody else can
                {group ? "." : ", and nothing is shared until you add a friend or join a group."}
              </p>
              <ProfileForm
                profile={data.profile}
                submit={group ? "Join the group" : "Continue"}
                pending={busy}
                onSaving={group ? () => setHeld(group) : undefined}
                onSaved={
                  group
                    ? async () => {
                        if (!(await join(group.name))) setHeld(null);
                      }
                    : undefined
                }
              />
            </CardContent>
          </Card>
        )
      ) : error ? (
        <div className="space-y-3">
          <p className="text-sm">This page didn&apos;t load. Check your connection and try again.</p>
          <Button variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Loading…</p>
      )}
    </div>
  );
}
