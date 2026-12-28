"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserMinus } from "lucide-react";
import { ConfirmButton } from "@/components/social/confirm-button";
import { GroupRow } from "@/components/social/group-row";
import { LinkBox } from "@/components/social/link-box";
import { PersonRow } from "@/components/social/person-row";
import { ProfileForm } from "@/components/social/profile-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { socialCall, useSocial, useSocialAction } from "@/hooks/use-social";
import { inviteUrl } from "@/lib/social/invite";
import type { Social } from "@/lib/social/types";

const WHAT_THEY_SEE =
  "your name, your plan, how much you've read, whether you're on track, and the last day you read";

export default function FriendsPage() {
  const { data, error, refetch } = useSocial();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Friends</h1>
      {data ? (
        data.profile.name ? (
          <Connected data={data} />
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

function Connected({ data }: { data: Social }) {
  const { run, busy } = useSocialAction();
  const router = useRouter();
  const [link, setLink] = useState("");
  const [groupName, setGroupName] = useState("");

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
                  <span className="min-w-0 truncate font-medium">{r.name}</span>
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add a friend</CardTitle>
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
          <Search sent={data.sent} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Groups</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {data.challenge && (
            <div className="space-y-3 rounded-lg border p-4">
              <p className="font-medium">{data.challenge.name}</p>
              <p className="text-sm text-muted-foreground">
                Join to see how everyone in the challenge is doing. They&apos;ll see your progress too.
                {data.challenge.confirmTelegram && " First, sign in with Telegram once so we can check you're in the group chat."}
              </p>
              {data.challenge.confirmTelegram ? (
                <Button asChild size="sm" className="relative z-10">
                  <a href="/api/auth/telegram/start?link=1&next=/friends" rel="nofollow">
                    Confirm with Telegram
                  </a>
                </Button>
              ) : (
                <Button
                  size="sm"
                  className="relative z-10"
                  disabled={busy}
                  onClick={async () => {
                    const g = await run("join-challenge");
                    if (g) router.push(`/groups/${g.id}`);
                  }}
                >
                  Join the group
                </Button>
              )}
            </div>
          )}
          {data.groups.length > 0 && (
            <ul className="divide-y">
              {data.groups.map((g) => (
                <GroupRow key={g.id} group={g} />
              ))}
            </ul>
          )}
          <form
            className="space-y-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const g = await run("create-group", { name: groupName });
              if (g) router.push(`/groups/${g.id}`);
            }}
          >
            <Label htmlFor="group-name">Start a group</Label>
            <div className="relative z-10 flex gap-2">
              <Input
                id="group-name"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Group name"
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What you share</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Friends and people in your groups can see {WHAT_THEY_SEE}. They never see your email.
          </p>
          <ProfileForm profile={data.profile} submit="Save" onSaved={() => toast.success("Saved")} />
          <ConfirmButton
            className="relative z-10"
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
        </CardContent>
      </Card>
    </>
  );
}

function Search({ sent }: { sent: { id: string; name: string }[] }) {
  const { run, busy } = useSocialAction();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ id: string; name: string }[] | null>(null);
  const [searching, setSearching] = useState(false);

  return (
    <div className="space-y-3">
      <form
        className="space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setSearching(true);
          try {
            setFound(await socialCall<{ id: string; name: string }[]>("search", { q }));
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "The search didn't work");
          } finally {
            setSearching(false);
          }
        }}
      >
        <Label htmlFor="friend-search">Or search by name</Label>
        <div className="relative z-10 flex gap-2">
          <Input
            id="friend-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            minLength={3}
            maxLength={40}
            required
          />
          <Button type="submit" variant="outline" disabled={searching}>
            Search
          </Button>
        </div>
      </form>
      <div aria-live="polite">
        {found &&
          (found.length ? (
            <ul className="divide-y">
              {found.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">{p.name}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="relative z-10"
                    disabled={busy}
                    onClick={async () => {
                      if (await run("request", { user: p.id })) {
                        setFound(found.filter((x) => x.id !== p.id));
                        toast.success("Request sent");
                      }
                    }}
                  >
                    Send request
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nobody found. Only people who chose to be found show up here, so an invite link may work better.
            </p>
          ))}
      </div>
      {sent.length > 0 && (
        <p className="text-sm text-muted-foreground">Waiting for an answer from {sent.map((s) => s.name).join(", ")}.</p>
      )}
    </div>
  );
}
