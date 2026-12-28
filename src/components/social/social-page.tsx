"use client";

import { ProfileForm } from "@/components/social/profile-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSocial } from "@/hooks/use-social";
import type { Social } from "@/lib/social/types";

export const WHAT_THEY_SEE =
  "your name and username, your plan, how much you've read, whether you're on track, and the last day you read";

/** Friends and Groups both need a name others will see before anything else. */
export function SocialPage({ title, children }: { title: string; children: (data: Social) => React.ReactNode }) {
  const { data, error, refetch } = useSocial();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      {data ? (
        data.profile.name ? (
          children(data)
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Read with other people</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Add friends and join groups to see how each other&apos;s reading is going. Friends and
                people in your groups can see {WHAT_THEY_SEE}. Nobody else can, and nothing is shared
                until you add a friend or join a group.
              </p>
              <ProfileForm profile={data.profile} submit="Continue" />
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
