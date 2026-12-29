"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { NameForm } from "@/components/social/name-form";
import { Front } from "@/components/simple/front";
import { bigButton } from "@/components/simple/classes";
import { BigButton, Loading } from "@/components/simple/ui";
import { useMe } from "@/hooks/use-me";
import { socialCall, useSocial, useSocialAction } from "@/hooks/use-social";
import { cn } from "@/lib/utils";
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

  if (me === undefined || invite === null) return <Front title="Your invite"><Loading /></Front>;
  if (me) return <SignedIn invite={invite} />;
  return (
    <Front title="A friend invited you to read the Bible together" note="Get an account or sign in to see who it's from. Your invite will be waiting.">
      <div className="space-y-2">
        <Link href="/request-account" className={bigButton}>Get started</Link>
        <Link href="/login" className={cn(bigButton, "bg-transparent text-primary")}>I have an account</Link>
      </div>
    </Front>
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
      <Front title="This invite didn't open" note={error.message}>
        <Link href="/groups" className={bigButton}>Go to Friends</Link>
      </Front>
    );
  }
  if (!seen || !social) return <Front title="Your invite"><Loading /></Front>;

  const accept = async () => {
    const done = await run("accept", { invite });
    if (done) router.replace(done.next);
  };
  const group = seen.kind === "group";
  const quiet = cn(bigButton, "bg-transparent text-primary");
  return (
    <Front
      title={group ? `Join ${seen.name}` : `${seen.name} wants to read with you`}
      note={
        seen.already
          ? group
            ? "You're already in this group."
            : "You're already friends."
          : `${group ? `${count(seen.members, "member")}. You'll all` : "You'll"} see each other's plan and the chapters you read each day. You can stop at any time.`
      }
    >
      {seen.already ? (
        <Link href={group ? `/groups/${seen.id}` : "/groups"} className={bigButton}>{group ? "Open the group" : "See friends"}</Link>
      ) : social.profile.name ? (
        <div className="space-y-2">
          <BigButton onClick={accept} disabled={busy}>{group ? "Join" : "Accept"}</BigButton>
          <Link href="/today" className={quiet}>Not now</Link>
        </div>
      ) : (
        <NameForm profile={social.profile} submit={group ? "Join" : "Accept"} pending={busy} onSaved={accept} />
      )}
    </Front>
  );
}
