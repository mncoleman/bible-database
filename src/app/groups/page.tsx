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
import { socialCall, useJoinChallenge, useMarkSeen, useNotices, useSocial, useSocialAction } from "@/hooks/use-social";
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
      <AddSheet open={adding} onClose={() => setAdding(false)} sent={data.sent} />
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
  return <Row label={name} note="Join to see each other's progress" disabled={busy} onClick={() => join(name)} />;
}

function SetUp({ data, joining }: { data: Social; joining: boolean }) {
  const { join, busy } = useJoinChallenge();
  const group = joining ? data.challenge : null;
  return (
    <Page title="Friends">
      <Surface className="space-y-5 p-6">
        <p>
          Friends and people in your groups see your name, your plan and how your reading is going. Nobody else does.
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

function AddSheet({ open, onClose, sent }: { open: boolean; onClose: () => void; sent: Named[] }) {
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
      title={{ menu: "Add", link: "Invite a friend", find: "Find someone", group: "Start a group" }[step]}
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
          <Row lead={<Search className={icon} />} label="Find someone" onClick={() => setStep("find")} />
          <Row lead={<UsersRound className={icon} />} label="Start a group" onClick={() => setStep("group")} />
        </List>
      )}
      {step === "link" && <LinkBox url={link} text="Read the Bible with me" />}
      {step === "find" && <Find sent={sent} />}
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

function Find({ sent }: { sent: Named[] }) {
  const { run, busy } = useSocialAction();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Named[] | null>(null);
  const [searching, setSearching] = useState(false);
  return (
    <>
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setSearching(true);
          try {
            setFound(await socialCall<Named[]>("search", { q }));
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "The search didn't work");
          } finally {
            setSearching(false);
          }
        }}
      >
        <Input type="search" aria-label="Name or username" placeholder="Name or username" className="h-13 bg-card px-4 text-base" value={q} onChange={(e) => setQ(e.target.value)} required minLength={3} maxLength={40} />
        <BigButton type="submit" disabled={searching}>Search</BigButton>
      </form>
      <div aria-live="polite">
        {found?.length === 0 && <p className="text-center text-muted-foreground">Nobody found. An invite link always works.</p>}
        {!!found?.length && (
          <List>
            {found.map((p) => {
              const asked = sent.some((s) => s.id === p.id);
              return (
                <Row
                  key={p.id}
                  lead={<Avatar name={p.name} />}
                  label={p.name}
                  note={p.username && `@${p.username}`}
                  value={asked ? "Sent" : "Add"}
                  trail={null}
                  disabled={busy || asked}
                  onClick={async () => {
                    if (await run("request", { user: p.id })) toast.success("Request sent");
                  }}
                />
              );
            })}
          </List>
        )}
      </div>
    </>
  );
}
