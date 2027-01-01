"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Copy, Link2, Plus, Search, Share2, UsersRound, X } from "lucide-react";
import { toast } from "sonner";
import { PersonSheet } from "@/components/simple/person-sheet";
import { PersonRow, byToday } from "@/components/simple/people";
import { field } from "@/components/simple/classes";
import { Avatar, BigButton, List, Loading, Page, Ring, Row, Sheet, Surface, TextButton } from "@/components/simple/ui";
import { NameForm } from "@/components/social/name-form";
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
  const [adding, setAdding] = useState<Step | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  useEffect(() => {
    const at = ({ "#add": "menu", "#invite": "link" } as const)[window.location.hash];
    if (!at) return;
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAdding(at);
  }, []);
  const newest = notices?.some((n) => n.isNew && n.kind !== "reply") ? notices[0].at : null;
  useEffect(() => {
    if (newest) markSeen(newest);
  }, [newest, markSeen]);

  if (!data) {
    return (
      <Page title="Groups">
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
  if (!data.profile.name) return <SetUp data={data} joining={joining} inviting={adding === "link"} />;

  return (
    <Page
      title="Groups"
      action={
        <TextButton onClick={() => setAdding("menu")}>
          <Plus aria-hidden className="h-5 w-5" /> Add
        </TextButton>
      }
    >
      {data.requests.length > 0 && (
        <List title="Wants to be friends">
          {data.requests.map((r) => <Request key={r.id} person={r} />)}
        </List>
      )}
      <List title="Your groups">
        {data.groups.map((g) => (
          <Row key={g.id} label={g.name} note={`${g.readToday} of ${g.members} read today`} lead={<Ring percent={(g.readToday / Math.max(1, g.members)) * 100} size={44} />} href={`/groups/${g.id}`} />
        ))}
        {data.challenge && <JoinRow name={data.challenge.name} />}
        {!data.groups.length && !data.challenge && <Row label="Start a group" onClick={() => setAdding("menu")} />}
      </List>
      <List title="Friends">
        {data.friends.length ? (
          byToday(data.friends).map((p) => <PersonRow key={p.id} person={p} onOpen={() => setPerson(p.id)} />)
        ) : (
          <Row label="Add a friend" onClick={() => setAdding("menu")} />
        )}
      </List>
      <PersonSheet person={data.friends.find((p) => p.id === person) ?? null} link="friend" you={false} onClose={() => setPerson(null)} />
      {adding && <AddSheet first={adding} onClose={() => setAdding(null)} />}
    </Page>
  );
}

function Request({ person: r }: { person: Named }) {
  const { run, busy } = useSocialAction();
  return (
    <Row
      // The smallest phones need the room for the name.
      lead={<span className="max-[359px]:hidden"><Avatar id={r.id} name={r.name} /></span>}
      label={r.name}
      trail={
        <span className="-mr-2.5 flex shrink-0 items-center">
          <button
            type="button"
            disabled={busy}
            onClick={() => run("answer", { user: r.id, accept: true })}
            className="h-10 whitespace-nowrap rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
          >
            Accept
          </button>
          <button
            type="button"
            disabled={busy}
            aria-label={`Decline ${r.name}`}
            onClick={() => run("answer", { user: r.id, accept: false })}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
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
  return <Row label={name} help="Join to see each other's progress" disabled={busy} onClick={() => join(name)} />;
}

function SetUp({ data, joining, inviting }: { data: Social; joining: boolean; inviting: boolean }) {
  const { join, busy } = useJoinChallenge();
  const group = joining ? data.challenge : null;
  return (
    <Page title={inviting ? "Invite a friend" : "Groups"}>
      <Surface className="space-y-5 p-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight">What&apos;s your name?</h2>
          <p className="mt-1 text-muted-foreground">Only friends and your groups see it, with your plan and what you read each day.</p>
        </div>
        <NameForm
          profile={data.profile}
          submit={group ? "Join the group" : "Continue"}
          pending={busy}
          onSaved={group ? () => void join(group.name) : undefined}
        />
      </Surface>
    </Page>
  );
}

type Step = "menu" | "link" | "find" | "group";

function AddSheet({ first, onClose }: { first: Step; onClose: () => void }) {
  const { run, busy } = useSocialAction();
  const router = useRouter();
  const [step, setStep] = useState<Step>(first);
  const [name, setName] = useState("");
  const icon = "h-5 w-5 shrink-0 text-primary";
  return (
    <Sheet
      open
      onClose={onClose}
      title={{ menu: "Add", link: "Invite a friend", find: "Find someone", group: "Start a group" }[step]}
      help={step === "link" ? "Send them this link. It adds one person and works for 14 days." : undefined}
    >
      {step === "menu" && (
        <List>
          <Row
            lead={<Link2 className={icon} />}
            label="Invite a friend"
            onClick={() => setStep("link")}
          />
          <Row lead={<Search className={icon} />} label="Find someone" onClick={() => setStep("find")} />
          <Row lead={<UsersRound className={icon} />} label="Start a group" onClick={() => setStep("group")} />
        </List>
      )}
      {step === "link" && <InviteLink />}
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
          <Input aria-label="Group name" placeholder="Group name" className="h-13 bg-(--glass-bg) px-4 text-base" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />
          <BigButton type="submit" disabled={busy}>Create</BigButton>
        </form>
      )}
    </Sheet>
  );
}

/** A fresh link, ready to send. */
function InviteLink() {
  const { run } = useSocialAction();
  const [link, setLink] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const asked = useRef(false);
  const make = useCallback(async () => {
    setFailed(false);
    const made = await run("friend-link");
    if (made) setLink(inviteUrl("f", made.token));
    else setFailed(true);
  }, [run]);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void make();
  }, [make]);

  const copy = () =>
    navigator.clipboard.writeText(link!).then(
      () => toast.success("Link copied"),
      () => toast.message("Copy this link", { description: link, duration: 15000 })
    );
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  if (failed) return <BigButton onClick={make}>Try again</BigButton>;
  return (
    <div className="space-y-2">
      {canShare && (
        <BigButton disabled={!link} onClick={() => void navigator.share({ text: "Read the Bible with me", url: link! }).catch(() => {})}>
          <Share2 aria-hidden className="h-4 w-4" /> Send the link
        </BigButton>
      )}
      <BigButton disabled={!link} onClick={copy} className={canShare ? "bg-transparent text-primary" : undefined}>
        <Copy aria-hidden className="h-4 w-4" /> Copy the link
      </BigButton>
    </div>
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
      <Input type="search" aria-label="Name or username" placeholder="Name or username" className={field} value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={40} />
      <div aria-live="polite" className="space-y-5">
        {people?.length ? (
          <List>
            {people.map((p) => {
              const settled = p.link === "friend" || p.link === "sent";
              return (
                <Row
                  key={p.id}
                  lead={<Avatar id={p.id} name={p.name} />}
                  label={p.name}
                  note={p.username && `@${p.username}`}
                  value={p.link === "friend" ? "Friend" : p.link === "sent" ? "Sent" : p.link === "received" ? "Accept" : "Add"}
                  trail={null}
                  disabled={busy || settled}
                  onClick={async () => {
                    const asked = p.link === "received";
                    if (await run(asked ? "answer" : "request", asked ? { user: p.id, accept: true } : { user: p.id })) {
                      toast.success(asked ? `You and ${p.name} are friends` : "Request sent");
                    }
                  }}
                />
              );
            })}
          </List>
        ) : error ? (
          <BigButton onClick={() => refetch()}>Try again</BigButton>
        ) : people ? (
          <p className="text-center text-muted-foreground">Nobody found. An invite link always works.</p>
        ) : (
          <Loading />
        )}
        {hasNextPage && <BigButton className="bg-transparent text-primary" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>Show more</BigButton>}
      </div>
    </>
  );
}
