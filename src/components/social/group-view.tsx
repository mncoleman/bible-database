"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { toast } from "sonner";
import { ChallengeNow, ChallengeYear } from "@/components/challenge-status";
import { PersonSheet } from "@/components/simple/person-sheet";
import { PersonRow, byToday } from "@/components/simple/people";
import { BigButton, List, Loading, Page, Segmented, Sheet, Surface } from "@/components/simple/ui";
import { ConfirmButton } from "@/components/social/confirm-button";
import { LinkBox } from "@/components/social/link-box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGroup, useSocialAction } from "@/hooks/use-social";
import { inviteUrl } from "@/lib/social/invite";
import type { GroupDetail } from "@/lib/social/types";

const back = { href: "/groups", label: "Friends" };

export function GroupView({ id }: { id: string }) {
  const { data, error } = useGroup(id);
  if (data) return <Group group={data} />;
  return (
    <Page title="Group" back={back}>
      {error ? <Surface className="p-6">{error.message}</Surface> : <Loading />}
    </Page>
  );
}

function Group({ group: g }: { group: GroupDetail }) {
  const [person, setPerson] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  const [view, setView] = useState<"people" | "status">("people");
  return (
    <Page
      title={g.name}
      back={back}
      action={
        <button
          type="button"
          aria-label="Group options"
          onClick={() => setManaging(true)}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-(--glass-bg) text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Ellipsis className="h-5 w-5" />
        </button>
      }
    >
      {g.isChallenge && (
        <Segmented
          label="Show"
          value={view}
          options={[
            { value: "people", label: "People" },
            { value: "status", label: "Status" },
          ]}
          onChange={setView}
        />
      )}
      {view === "status" ? (
        <>
          <ChallengeNow title="Where each plan is today" />
          <ChallengeYear />
        </>
      ) : (
        <List title={`${g.readToday} of ${g.members} read today`}>
          {byToday(g.people).map((p) => (
            <PersonRow key={p.id} person={p} you={p.id === g.me} onOpen={() => setPerson(p.id)} />
          ))}
        </List>
      )}
      <PersonSheet
        person={g.people.find((p) => p.id === person) ?? null}
        link={person ? g.links[person] : undefined}
        you={person === g.me}
        removeFrom={g.canRemove ? g : null}
        onClose={() => setPerson(null)}
      />
      <Manage group={g} open={managing} onClose={() => setManaging(false)} />
    </Page>
  );
}

function Manage({ group: g, open, onClose }: { group: GroupDetail; open: boolean; onClose: () => void }) {
  const { run, busy } = useSocialAction();
  const router = useRouter();
  const [name, setName] = useState(g.name);
  const gone = async (action: string) => {
    if (await run(action, { group: g.id })) router.replace("/groups");
  };
  return (
    <Sheet open={open} onClose={onClose} title={g.name}>
      {g.isOwner && g.inviteToken && (
        <section className="space-y-2">
          <h3 className="px-1 text-sm text-muted-foreground">Invite link</h3>
          <LinkBox url={inviteUrl("g", g.inviteToken)} text={`Join ${g.name}`} />
        </section>
      )}
      {g.isOwner && (
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("rename-group", { group: g.id, name })) toast.success("Saved");
          }}
        >
          <label htmlFor="rename" className="block px-1 text-sm text-muted-foreground">Name</label>
          <div className="flex gap-2">
            <Input id="rename" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />
            <Button type="submit" variant="outline" disabled={busy || name === g.name}>Save</Button>
          </div>
        </form>
      )}
      <div className="space-y-2 [&>button]:h-12 [&>button]:w-full [&>button]:text-base">
        {g.isOwner && (
          <ConfirmButton
            title="Replace the invite link?"
            text="The current link will stop working. People already in the group stay in it."
            confirm="Replace link"
            onConfirm={async () => {
              if (await run("reset-link", { group: g.id })) toast.success("The old link no longer works");
            }}
          >
            Replace link
          </ConfirmButton>
        )}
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
            className="text-destructive"
            title={`Delete ${g.name}?`}
            text="It will be gone for everyone in it. This can't be undone. Nobody loses their own reading log."
            confirm="Delete group"
            onConfirm={() => gone("delete-group")}
          >
            Delete group
          </ConfirmButton>
        )}
      </div>
      <BigButton onClick={onClose}>Done</BigButton>
    </Sheet>
  );
}
