"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Search as SearchIcon, UserMinus } from "lucide-react";
import { ConfirmButton } from "@/components/social/confirm-button";
import { LinkBox } from "@/components/social/link-box";
import { PersonRow } from "@/components/social/person-row";
import { SocialPage, WHAT_THEY_SEE } from "@/components/social/social-page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { usePeople, useSocialAction } from "@/hooks/use-social";
import { inviteUrl } from "@/lib/social/invite";
import type { Named, Social } from "@/lib/social/types";

export default function FriendsPage() {
  return <SocialPage title="Friends">{(data) => <Connected data={data} />}</SocialPage>;
}

function Connected({ data }: { data: Social }) {
  const { run, busy } = useSocialAction();
  const [link, setLink] = useState("");

  return (
    <>
      {data.requests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Friend requests</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {data.requests.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <Who person={r} />
                  <span className="relative z-10 flex shrink-0 gap-2">
                    <Button size="sm" disabled={busy} onClick={() => run("answer", { user: r.id, accept: true })}>
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => run("answer", { user: r.id, accept: false })}
                    >
                      Decline
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your friends</CardTitle>
        </CardHeader>
        <CardContent>
          {data.friends.length ? (
            <ul className="divide-y">
              {data.friends.map((p) => (
                <PersonRow
                  key={p.id}
                  person={p}
                  details
                  action={
                    <ConfirmButton
                      variant="ghost"
                      size="icon"
                      className="relative z-10 -mt-1.5 text-muted-foreground"
                      aria-label={`Remove ${p.name}`}
                      title={`Remove ${p.name}?`}
                      text="You'll stop seeing each other's progress, unless you're in a group together. They aren't told."
                      confirm="Remove"
                      onConfirm={() => run("remove-friend", { user: p.id })}
                    >
                      <UserMinus className="h-4 w-4" />
                    </ConfirmButton>
                  }
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No friends added yet.</p>
          )}
        </CardContent>
      </Card>

      <People />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invite a friend</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Send someone an invite link. Each link adds one person and works for 14 days.
            </p>
            {link ? (
              <LinkBox url={link} text="Read the Bible with me" />
            ) : null}
            <Button
              variant={link ? "outline" : "default"}
              className="relative z-10"
              disabled={busy}
              onClick={async () => {
                const made = await run("friend-link");
                if (made) setLink(inviteUrl("f", made.token));
              }}
            >
              {link ? "Make another link" : "Make an invite link"}
            </Button>
          </div>
          {data.sent.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Waiting for an answer from {data.sent.map((s) => (s.username ? `${s.name} (@${s.username})` : s.name)).join(", ")}.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What you share</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Friends and people in your groups can see {WHAT_THEY_SEE}. They never see your email, or your Telegram username unless you choose to show it.
          </p>
          <p className="text-sm">
            You appear as <span className="font-medium">{data.profile.name}</span>
            {data.profile.username && ` (@${data.profile.username})`}. Your profile is{" "}
            {data.profile.findable ? "public" : "private"}.
          </p>
          <div className="relative z-10 flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link href="/settings#profile">Edit profile</Link>
            </Button>
            <ConfirmButton
              title="Cancel your invite links?"
              text="Any friend invite links you've sent that haven't been used will stop working."
              confirm="Cancel links"
              onConfirm={async () => {
                if (await run("cancel-links")) {
                  setLink("");
                  toast.success("Your unused links no longer work");
                }
              }}
            >
              Cancel unused invite links
            </ConfirmButton>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

const Who = ({ person: p }: { person: Named }) => (
  <span className="min-w-0">
    <span className="block truncate font-medium">{p.name}</span>
    {p.username && <span className="block truncate text-xs text-muted-foreground">@{p.username}</span>}
  </span>
);

/** Everyone who chose to be listed, to look through or search. */
function People() {
  const { run, busy } = useSocialAction();
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(typed.trim()), 250);
    return () => clearTimeout(t);
  }, [typed]);
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = usePeople(q);
  const people = data?.pages.flatMap((p) => p.people);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Find people</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search people"
            placeholder="Name or username"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            maxLength={40}
            className="pl-9"
          />
        </div>
        <div aria-live="polite">
          {people?.length ? (
            <ul className="max-h-96 divide-y overflow-y-auto overscroll-contain">
              {people.map((p) => (
                <li key={p.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                  <Who person={p} />
                  {p.link === "friend" || p.link === "sent" ? (
                    <span className="shrink-0 text-sm text-muted-foreground">{p.link === "friend" ? "Friend" : "Request sent"}</span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="shrink-0"
                      disabled={busy}
                      onClick={async () => {
                        const asked = p.link === "received";
                        const done = asked
                          ? await run("answer", { user: p.id, accept: true })
                          : await run("request", { user: p.id });
                        if (done) toast.success(asked ? `You and ${p.name} are friends` : "Request sent");
                      }}
                    >
                      {p.link === "received" ? "Accept request" : "Add friend"}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : error ? (
            <p className="text-sm">
              The list didn&apos;t load.{" "}
              <button type="button" className="underline underline-offset-4" onClick={() => refetch()}>
                Try again
              </button>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {!people ? "Loading…" : q ? "No public profile matches that." : "No public profiles yet."}
            </p>
          )}
        </div>
        {hasNextPage && (
          <Button variant="outline" size="sm" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
            Show more
          </Button>
        )}
        <p className="text-sm text-muted-foreground">
          Only people with a public profile are here.
        </p>
      </CardContent>
    </Card>
  );
}
