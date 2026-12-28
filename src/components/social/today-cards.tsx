"use client";

import Link from "next/link";
import { GroupRow } from "@/components/social/group-row";
import { PersonRow } from "@/components/social/person-row";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSocial } from "@/hooks/use-social";
import { count } from "@/lib/plan/plan";

const SHOWN = 5;

function CardTop({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <Button asChild variant="ghost" size="sm" className="relative z-10">
        <Link href={href}>{link}</Link>
      </Button>
    </div>
  );
}

/** Nothing to show until there's a friend or a request. */
export function FriendsCard() {
  const { data } = useSocial();
  if (!data || (!data.friends.length && !data.requests.length)) return null;
  return (
    <Card>
      <CardContent className="space-y-4">
        <CardTop title="Friends" href="/friends" link={data.friends.length > SHOWN ? `See all ${data.friends.length}` : "See friends"} />
        {data.requests.length > 0 && (
          <p className="text-sm">
            <Link href="/friends" className="relative z-10 font-medium underline underline-offset-4">
              {count(data.requests.length, "friend request")}
            </Link>{" "}
            waiting for you.
          </p>
        )}
        {data.friends.length > 0 && (
          <ul className="divide-y">
            {data.friends.slice(0, SHOWN).map((p) => (
              <PersonRow key={p.id} person={p} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function GroupsCard() {
  const { data } = useSocial();
  if (!data || (!data.groups.length && !data.challenge)) return null;
  return (
    <Card>
      <CardContent className="space-y-3">
        <CardTop title="Groups" href="/groups" link="See groups" />
        {data.groups.length > 0 && (
          <ul className="divide-y">
            {data.groups.map((g) => (
              <GroupRow key={g.id} group={g} />
            ))}
          </ul>
        )}
        {data.challenge && (
          <p className="text-sm text-muted-foreground">
            {data.challenge.name} has a group here.{" "}
            <Link href="/groups?join=challenge" className="relative z-10 text-foreground underline underline-offset-4">
              Join it
            </Link>{" "}
            to see how everyone&apos;s reading is going.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
