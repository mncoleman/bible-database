"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ProfileForm } from "@/components/social/profile-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMe } from "@/hooks/use-me";
import { socialCall, useSocial, useSocialAction } from "@/hooks/use-social";
import { count } from "@/lib/plan/plan";
import { dropInvite, keepInvite } from "@/lib/social/invite";
import type { InvitePreview } from "@/lib/social/types";

const onHash = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};

export default function InvitePage() {
  const invite = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => null);
  const { data: me } = useMe();

  useEffect(() => {
    if (!invite || me === undefined) return;
    if (me) dropInvite();
    else keepInvite(invite);
  }, [invite, me]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <Card className="w-full max-w-md">
        {me === undefined || invite === null ? (
          <CardContent className="text-sm text-muted-foreground">Loading…</CardContent>
        ) : me ? (
          <SignedIn invite={invite} />
        ) : (
          <>
            <CardHeader>
              <CardTitle className="text-xl" role="heading" aria-level={1}>
                Someone invited you to read the Bible together
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Sign in to see who it&apos;s from. If you don&apos;t have an account yet, request one, then open
                this link again once it&apos;s approved.
              </p>
              <div className="relative z-10 flex flex-wrap gap-2">
                <Button asChild>
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/request-account">Get an account</Link>
                </Button>
              </div>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}

function SignedIn({ invite }: { invite: string }) {
  const router = useRouter();
  const { run, busy } = useSocialAction();
  const { data: social } = useSocial();
  const { data: seen, error } = useQuery({
    queryKey: ["invite", invite],
    queryFn: () => socialCall<InvitePreview>("preview", { invite }),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  if (error) {
    return (
      <CardContent className="space-y-4">
        <p>{error.message}</p>
        <Button asChild variant="outline" className="relative z-10">
          <Link href="/friends">Go to Friends</Link>
        </Button>
      </CardContent>
    );
  }
  if (!seen || !social) return <CardContent className="text-sm text-muted-foreground">Loading…</CardContent>;

  const accept = async () => {
    const done = await run("accept", { invite });
    if (done) router.replace(done.next);
  };
  const group = seen.kind === "group";
  return (
    <>
      <CardHeader>
        <CardTitle className="text-xl text-balance" role="heading" aria-level={1}>
          {group ? `Join ${seen.name}` : `${seen.name} wants to read with you`}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {seen.already
            ? group
              ? "You're already in this group."
              : "You're already friends."
            : `${group ? `This group has ${count(seen.members, "member")}. You'll all` : "You'll"} see each other's plan, how much you've read, whether you're on track, and the chapters you read each day. You can stop at any time.`}
        </p>
        {seen.already ? (
          <Button asChild className="relative z-10">
            <Link href={group ? `/groups/${seen.id}` : "/friends"}>{group ? "Open the group" : "See friends"}</Link>
          </Button>
        ) : social.profile.name ? (
          <div className="relative z-10 flex gap-2">
            <Button onClick={accept} disabled={busy}>
              {group ? "Join" : "Accept"}
            </Button>
            <Button asChild variant="outline">
              <Link href="/today">Not now</Link>
            </Button>
          </div>
        ) : (
          <ProfileForm profile={social.profile} submit={group ? "Join" : "Accept"} onSaved={accept} />
        )}
      </CardContent>
    </>
  );
}
