"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CircleCheck, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Pill } from "@/components/pill";
import { ConfirmButton } from "@/components/social/confirm-button";
import { LinkBox } from "@/components/social/link-box";
import { PersonRow } from "@/components/social/person-row";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useGroup, useSocialAction } from "@/hooks/use-social";
import { inviteUrl } from "@/lib/social/invite";
import { cycleByKey, shortDate } from "@/lib/plan/plan";
import { tally } from "@/lib/social/tally";
import type { GroupDetail, Person } from "@/lib/social/types";

export function GroupView({ id }: { id: string }) {
  const { data, error } = useGroup(id);
  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/groups">
          <ArrowLeft className="h-4 w-4" />
          Groups
        </Link>
      </Button>
      {error ? (
        <p className="text-sm">{error.message}</p>
      ) : data ? (
        <Group group={data} />
      ) : (
        <p className="text-sm text-muted-foreground">Loading…</p>
      )}
    </div>
  );
}

/** Everyone in the same group plan together, soonest finish first, then people
 *  with their own plan, then those without one. */
function byPlan(people: Person[]): [string, Person[]][] {
  const end = (key: string) => cycleByKey(key)?.end ?? (key === "own" ? 1e8 : 1e9);
  // Not Map.groupBy: phones from before 2024 don't have it.
  const groups = new Map<string, Person[]>();
  for (const p of people) {
    const key = p.groupPlan ?? (p.plan ? "own" : "none");
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups].sort(
    ([a], [b]) => end(a) - end(b) || a.localeCompare(b)
  );
}

const planLabel = (p: Person) =>
  p.groupPlan ? cycleByKey(p.groupPlan)!.plan.name : p.plan ? "Own plan" : "No plan";

/** Each plan someone here is on, with how many, in the order they're listed. */
function planFilters(people: Person[]): [string, number][] {
  const n = new Map<string, number>();
  for (const [, list] of byPlan(people)) {
    for (const p of list) n.set(planLabel(p), (n.get(planLabel(p)) ?? 0) + 1);
  }
  return [...n];
}

function FriendAction({ person: p, link }: { person: Person; link?: "friend" | "sent" | "received" }) {
  const { run, busy } = useSocialAction();
  if (link === "friend") return <p className="text-xs text-muted-foreground">Friends</p>;
  if (link === "sent") return <p className="text-xs text-muted-foreground">Friend request sent</p>;
  return (
    <Button
      size="sm"
      variant="outline"
      className="relative z-10"
      disabled={busy}
      aria-label={link ? `Accept ${p.name}'s friend request` : `Add ${p.name} as a friend`}
      onClick={async () => {
        const done = link ? await run("answer", { user: p.id, accept: true }) : await run("request", { user: p.id });
        if (done) toast.success(link ? `You and ${p.name} are now friends` : "Request sent");
      }}
    >
      <UserPlus className="h-4 w-4" />
      {link ? "Accept request" : "Add friend"}
    </Button>
  );
}

function planHeading(key: string) {
  const c = cycleByKey(key);
  if (c) return `${c.plan.name} plan, ${shortDate(c.start)} to ${shortDate(c.end, true)}`;
  return key === "own" ? "Own plans" : "No plan yet";
}

function Group({ group: g }: { group: GroupDetail }) {
  const { run, busy } = useSocialAction();
  const router = useRouter();
  const [name, setName] = useState(g.name);
  const [picked, setPicked] = useState("All");
  const plans = planFilters(g.people);
  // Whoever was in it may have changed plans since.
  const filter = plans.some(([label]) => label === picked) ? picked : "All";
  const people = filter === "All" ? g.people : g.people.filter((p) => planLabel(p) === filter);
  const t = tally(people);
  const gone = async (action: string) => {
    if (await run(action, { group: g.id })) router.replace("/groups");
  };
  const stats = [
    { label: "Members", value: String(t.members) },
    { label: "On track", value: t.following ? `${t.onTrack} of ${t.following}` : "0" },
    { label: "Read today", value: String(t.readToday) },
  ];

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-balance">{g.name}</h1>
        <p className="flex items-center gap-1.5 text-sm text-green-700 dark:text-green-400">
          <CircleCheck aria-hidden className="h-4 w-4" />
          You&apos;re a member
        </p>
      </div>
      {plans.length > 1 && (
        <div role="group" aria-label="Show people by plan" className="flex flex-wrap gap-1.5">
          <Pill on={filter === "All"} onClick={() => setPicked("All")}>
            Everyone ({g.people.length})
          </Pill>
          {plans.map(([label, n]) => (
            <Pill key={label} on={filter === label} onClick={() => setPicked(label)}>
              {label} ({n})
            </Pill>
          ))}
        </div>
      )}
      <Card>
        <CardContent>
          <dl className="grid grid-cols-3 gap-4 text-center">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse">
                <dt className="text-xs text-muted-foreground">{s.label}</dt>
                <dd className="text-lg font-semibold tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Members</CardTitle>
        </CardHeader>
        <CardContent>
          {byPlan(people).map(([key, list]) => (
            <section key={key} className="mb-6 last:mb-0">
              <h3 className="mb-3 text-sm font-medium text-muted-foreground">{planHeading(key)}</h3>
              <ul className="divide-y">
                {list.map((p) => (
                  <PersonRow
                    key={p.id}
                    person={p}
                    you={p.id === g.me}
                    details
                    showPlan={key === "own"}
                    action={
                      g.canRemove && p.id !== g.me ? (
                        <ConfirmButton
                          variant="ghost"
                          size="icon"
                          className="relative z-10 -mt-1.5 text-muted-foreground"
                          aria-label={`Remove ${p.name}`}
                          title={`Remove ${p.name} from the group?`}
                          text={
                            g.isChallenge
                              ? "They'll stop seeing the group, but they can join again. To keep someone out for good, remove their account on the Users page."
                              : "They'll stop seeing the group. The invite link changes too, so they can't use the old one to come back."
                          }
                          confirm="Remove"
                          onConfirm={() => run("remove-member", { group: g.id, user: p.id })}
                        >
                          <UserMinus className="h-4 w-4" />
                        </ConfirmButton>
                      ) : null
                    }
                    below={p.id !== g.me && <FriendAction person={p} link={g.links[p.id]} />}
                  />
                ))}
              </ul>
            </section>
          ))}
        </CardContent>
      </Card>

      {g.isOwner && g.inviteToken && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invite people</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Anyone with an account who has this link can join and see everyone&apos;s progress, so only share it
              with people you want in the group.
            </p>
            <LinkBox url={inviteUrl("g", g.inviteToken)} text={`Join ${g.name}`} />
            <ConfirmButton
              className="relative z-10"
              title="Replace the invite link?"
              text="The current link will stop working. People already in the group stay in it."
              confirm="Replace link"
              onConfirm={async () => {
                if (await run("reset-link", { group: g.id })) toast.success("The old link no longer works");
              }}
            >
              Replace link
            </ConfirmButton>
          </CardContent>
        </Card>
      )}

      {g.isOwner && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Group name</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await run("rename-group", { group: g.id, name })) toast.success("Saved");
              }}
            >
              <Label htmlFor="rename" className="sr-only">
                Group name
              </Label>
              <div className="relative z-10 flex gap-2">
                <Input id="rename" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />
                <Button type="submit" variant="outline" disabled={busy}>
                  Save
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        <ConfirmButton
          title={`Leave ${g.name}?`}
          text={
            g.isOwner
              ? g.members > 1
                ? "The person who has been in it longest will run it."
                : "You're the only member, so the group will be deleted."
              : "You'll stop seeing each other's progress, except for people who are your friends."
          }
          confirm="Leave"
          onConfirm={() => gone("leave-group")}
        >
          Leave group
        </ConfirmButton>
        {g.isOwner && (
          <ConfirmButton
            title={`Delete ${g.name}?`}
            text="It will be gone for everyone in it. This can't be undone. Nobody loses their own reading log."
            confirm="Delete group"
            onConfirm={() => gone("delete-group")}
          >
            Delete group
          </ConfirmButton>
        )}
      </div>
    </>
  );
}
