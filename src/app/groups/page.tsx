"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Link2, Plus, Search, UsersRound, X } from "lucide-react";
import { toast } from "sonner";
import { PersonSheet } from "@/components/simple/person-sheet";
import { PersonRow, byToday } from "@/components/simple/people";
import { Avatar, BigButton, List, Loading, Page, Ring, Row, Sheet, Surface, TextButton } from "@/components/simple/ui";
import { LinkBox } from "@/components/social/link-box";
import { ProfileForm } from "@/components/social/profile-form";
import { Input } from "@/components/ui/input";
import { useJoinChallenge, useMarkSeen, useNotices, usePeople, useSocial, useSocialAction } from "@/hooks/use-social";
import { inviteUrl } from "@/lib/social/invite";
import type { Named, Social } from "@/lib/social/types";

export default function FriendsPage() {
  return (
    <Suspense>
      <Friends />
    </Suspense>
  );
}

function Friends() {
  const joining = useSearchParams().get("join") === "challenge";
  const { data, error, refetch } = useSocial();
  const { data: notices } = useNotices();
  const markSeen = useMarkSeen();
  const [adding, setAdding] = useState(false);
  const [person, setPerson] = useState<string | null>(null);
  useEffect(() => {
    if (window.location.hash !== "#add") return;
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAdding(true);
  }, []);
  const newest = notices?.some((n) => n.isNew && n.kind !== "reply") ? notices[0].at : null;
  useEffect(() => {
    if (newest) markSeen(newest);
  }, [newest, markSeen]);

  if (!data) {
    return (
      <Page title="Friends">
        {error ? (
          <Surface className="space-y-4 p-6 text-center">
            <p>This page didn&apos;t load.</p>
            <BigButton onClick={() => refetch()}>Try again</BigButton>
          </Surface>
        ) : (
          <Loading />
        )}
      </Page>
    );
  }
  if (!data.profile.name) return <SetUp data={data} joining={joining} />;

  return (
    <Page
      title="Friends"
      action={
        <TextButton onClick={() => setAdding(true)}>
          <Plus aria-hidden className="h-5 w-5" /> Add
        </TextButton>
      }
    >
      {data.requests.length > 0 && (
        <List title="Wants to be friends">
          {data.requests.map((r) => <Request key={r.id} person={r} />)}
        </List>
      )}
      <List title="Groups">
        {data.groups.map((g) => (
          <Row key={g.id} label={g.name} note={`${g.readToday} of ${g.members} read today`} lead={<Ring percent={(g.readToday / Math.max(1, g.members)) * 100} size={44} />} href={`/groups/${g.id}`} />
        ))}
        {data.challenge && <JoinRow name={data.challenge.name} />}
        {!data.groups.length && !data.challenge && <Row label="Start a group" onClick={() => setAdding(true)} />}
      </List>
      <List title="Friends">
        {data.friends.length ? (
          byToday(data.friends).map((p) => <PersonRow key={p.id} person={p} onOpen={() => setPerson(p.id)} />)
        ) : (
          <Row label="Add a friend" onClick={() => setAdding(true)} />
        )}
      </List>
      <PersonSheet person={data.friends.find((p) => p.id === person) ?? null} link="friend" you={false} onClose={() => setPerson(null)} />
      <AddSheet open={adding} onClose={() => setAdding(false)} />
    </Page>
  );
}

function Request({ person: r }: { person: Named }) {
  const { run, busy } = useSocialAction();
  return (
    <Row
      lead={<Avatar name={r.name} />}
      label={r.name}
      trail={
        <span className="-mr-2.5 flex shrink-0 items-center">
          <button
            type="button"
            disabled={busy}
            onClick={() => run("answer", { user: r.id, accept: true })}
            className="h-10 whitespace-nowrap rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
          >
            Accept
          </button>
          <button
            type="button"
            disabled={busy}
            aria-label={`Decline ${r.name}`}
            onClick={() => run("answer", { user: r.id, accept: false })}
            className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </span>
      }
    />
  );
}

function JoinRow({ name }: { name: string }) {
  const { join, busy } = useJoinChallenge();
  return <Row label={name} note="Finish joining the group" disabled={busy} onClick={() => join(name)} />;
}

function SetUp({ data, joining }: { data: Social; joining: boolean }) {
  const { join, busy } = useJoinChallenge();
  const group = joining ? data.challenge : null;
  return (
    <Page title="Set up your profile">
      <Surface className="space-y-5 p-6">
        <p>
          {group && `You'll join ${group.name} when you save. `}
          Friends and people in your groups see your name, your plan, how your reading is going and the chapters you
          read each day. Nobody else does.
        </p>
        <ProfileForm
          profile={data.profile}
          submit={group ? "Save and join" : "Save"}
          pending={busy}
          onSaved={group ? () => void join(group.name) : undefined}
        />
      </Surface>
    </Page>
  );
}

type Step = "menu" | "link" | "find" | "group";

function AddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { run, busy } = useSocialAction();
  const router = useRouter();
  const [step, setStep] = useState<Step>("menu");
  const [link, setLink] = useState("");
  const [name, setName] = useState("");
  const close = () => {
    onClose();
    setStep("menu");
    setLink("");
  };
  const icon = "h-5 w-5 shrink-0 text-primary";
  return (
    <Sheet
      open={open}
      onClose={close}
      title={{ menu: "Add", link: "Invite a friend", find: "Find people", group: "Start a group" }[step]}
      note={step === "link" ? "This link adds one person and works for 14 days." : undefined}
    >
      {step === "menu" && (
        <List>
          <Row
            lead={<Link2 className={icon} />}
            label="Invite a friend"
            disabled={busy}
            onClick={async () => {
              const made = await run("friend-link");
              if (!made) return;
              setLink(inviteUrl("f", made.token));
              setStep("link");
            }}
          />
          <Row lead={<Search className={icon} />} label="Find people" onClick={() => setStep("find")} />
          <Row lead={<UsersRound className={icon} />} label="Start a group" onClick={() => setStep("group")} />
        </List>
      )}
      {step === "link" && <LinkBox url={link} text="Read the Bible with me" />}
      {step === "find" && <Find />}
      {step === "group" && (
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            const g = await run("create-group", { name });
            if (g) router.push(`/groups/${g.id}`);
          }}
        >
          <Input aria-label="Group name" placeholder="Group name" className="h-13 bg-card px-4 text-base" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />
          <BigButton type="submit" disabled={busy}>Create</BigButton>
        </form>
      )}
    </Sheet>
  );
}

/** Everyone with a public profile, to look through or search. */
function Find() {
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
    <>
      <Input type="search" aria-label="Name or username" placeholder="Name or username" className="h-13 bg-card px-4 text-base" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={40} />
      <div aria-live="polite" className="space-y-5">
        {people?.length ? (
          <List>
            {people.map((p) => (
              <Row
                key={p.id}
                lead={<Avatar name={p.name} />}
                label={p.name}
                note={p.username && `@${p.username}`}
                value={p.link ? { friend: "Friend", sent: "Sent", received: "Accept" }[p.link] : "Add"}
                trail={null}
                disabled={busy || p.link === "friend" || p.link === "sent"}
                onClick={async () => {
                  const asked = p.link === "received";
                  const done = asked ? await run("answer", { user: p.id, accept: true }) : await run("request", { user: p.id });
                  if (done) toast.success(asked ? `You and ${p.name} are now friends` : "Request sent");
                }}
              />
            ))}
          </List>
        ) : error ? (
          <BigButton onClick={() => refetch()}>That didn&apos;t load. Try again</BigButton>
        ) : (
          <p className="text-center text-muted-foreground">
            {!people ? "Loading…" : q ? "No public profile matches that. An invite link always works." : "No public profiles yet."}
          </p>
        )}
        {hasNextPage && <BigButton disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>Show more</BigButton>}
      </div>
    </>
  );
}
