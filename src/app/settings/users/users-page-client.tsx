"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, ChevronRight, Copy, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Pill } from "@/components/pill";
import { ConfirmButton } from "@/components/social/confirm-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { AccountRequest } from "@/lib/account-requests";
import { fromIso, shortDate } from "@/lib/plan/plan";
import { scrollToTop } from "@/components/simple/scroller";
import { cn } from "@/lib/utils";
import {
  createInvite,
  decide,
  deleteUser,
  resendWelcome,
  revokeInvite,
  sendPasswordReset,
  setAdmin,
  signOutUser,
  unlinkUserTelegram,
  updateAccount,
  type AdminUser,
  type Invite,
  type Result,
} from "./actions";

type Act = (action: () => Promise<Result>, after?: () => void) => void;

const VIEWS = { users: "Users", requests: "Requests", invites: "Invites" } as const;
type View = keyof typeof VIEWS;

const NEW_INVITE = "new-invite";
const EXPIRY = { "1": "1 day", "7": "7 days", "30": "30 days", "0": "Never" };

const when = (at: string) => format(new Date(at), "MMM d, yyyy, h:mm a");
const nameOf = (u: AdminUser) =>
  u.name || u.display_name || u.email || (u.telegram_username ? `@${u.telegram_username}` : "Telegram account");
const roleOf = (u: AdminUser) => (u.isOwner ? "Owner" : u.isAdmin ? "Admin" : null);
const contactOf = (u: AdminUser) =>
  u.email ?? (u.telegram_username ? `@${u.telegram_username} on Telegram` : "Signs in with Telegram");

const inviteStatus = (i: Invite) =>
  i.used_at ? "Used" : i.expires_at && new Date(i.expires_at) < new Date() ? "Expired" : "Active";

async function copyInvite(token: string, done: string) {
  const url = `${window.location.origin}/signup/${token}`;
  try {
    await navigator.clipboard.writeText(url);
    toast.success(done);
  } catch {
    toast.info(url, { duration: 15000 });
  }
}

/* What's open sits in the address, so Back returns to the list on a phone. */
const onHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const open = (id: string) => {
  window.location.hash = id;
};

export function UsersPageClient({
  users,
  invites,
  requests,
  iAmOwner,
}: {
  users: AdminUser[];
  invites: Invite[];
  requests: AccountRequest[];
  iAmOwner: boolean;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [picked, setPicked] = useState<View>(requests.length ? "requests" : "users");
  const [search, setSearch] = useState("");
  const hash = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => "");

  const find = (id: string) => ({
    user: users.find((u) => u.id === id),
    request: requests.find((r) => r.id === id),
    invite: invites.find((i) => i.id === id),
  });
  const chosen = find(hash);
  // Opened from a link, or after the last request is dealt with.
  const view: View = chosen.user ? "users" : chosen.request ? "requests" : chosen.invite ? "invites" : picked;
  const isOpen = hash === NEW_INVITE || !!(chosen.user || chosen.request || chosen.invite);

  const words = search.trim().toLowerCase();
  const list = {
    users: users
      .filter((u) =>
        [u.name, u.display_name, u.username, u.email, u.telegram_username].some((v) => v?.toLowerCase().includes(words))
      )
      .map((u) => ({ id: u.id, title: nameOf(u), text: contactOf(u), badge: roleOf(u) ?? (u.last_sign_in_at ? null : "Not signed in yet") })),
    requests: requests.map((r) => ({ id: r.id, title: r.name, text: r.email, badge: null })),
    invites: invites.map((i) => ({
      id: i.id,
      title: i.email ?? i.used_email ?? "Open invite",
      text: i.note || `Created ${format(new Date(i.created_at), "MMM d, yyyy")}`,
      badge: inviteStatus(i),
    })),
  }[view];
  // With room for both sides, the first one is open until another is picked.
  const shownId = isOpen ? hash : (list[0]?.id ?? "");
  const shown = find(shownId);

  useEffect(() => {
    if (isOpen && !window.matchMedia("(min-width: 64rem)").matches) scrollToTop();
  }, [isOpen, hash]);

  const close = () => {
    window.history.replaceState(null, "", window.location.pathname);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  const act: Act = (action, after) =>
    start(async () => {
      try {
        const r = await action();
        (r.ok ? toast.success : toast.error)(r.message, { duration: r.ok ? 3000 : 8000 });
        if (r.ok) after?.();
        router.refresh();
      } catch (e) {
        toast.error((e as Error).message);
      }
    });

  return (
    <div className="space-y-4">
      <div className={cn("flex flex-wrap items-center justify-between gap-3", isOpen && "max-lg:hidden")}>
        <h1 className="text-2xl font-bold">Users</h1>
        <Button onClick={() => open(NEW_INVITE)}>
          <UserPlus /> Invite someone
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
        <section aria-label="List" className={cn("min-w-0 space-y-3", isOpen && "max-lg:hidden")}>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <Pill
                key={v}
                on={view === v}
                onClick={() => {
                  setPicked(v);
                  close();
                }}
              >
                {VIEWS[v]} ({{ users, requests, invites }[v].length})
              </Pill>
            ))}
          </div>
          {view === "users" && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Search users"
                placeholder="Search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          )}
          <Card className="gap-0 overflow-hidden py-0">
            {list.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">
                {view === "users" ? "No one matches that search." : view === "requests" ? "No requests waiting." : "No invites yet."}
              </p>
            )}
            <ul className="divide-y divide-foreground/10 lg:max-h-[calc(100dvh-20rem)] lg:overflow-y-auto">
              {list.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    onClick={() => open(x.id)}
                    aria-current={x.id === shownId && hash !== NEW_INVITE ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/10",
                      x.id === shownId && "lg:bg-foreground/10"
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{x.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{x.text}</span>
                    </span>
                    {x.badge && <Badge variant={x.badge === "Active" ? "default" : "secondary"}>{x.badge}</Badge>}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground lg:hidden" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section aria-label="Details" className={cn("min-w-0 space-y-3 lg:sticky lg:top-20", !isOpen && "max-lg:hidden")}>
          <Button variant="ghost" size="sm" className="-ml-2 lg:hidden" onClick={close}>
            <ArrowLeft /> All {VIEWS[view].toLowerCase()}
          </Button>
          {hash === NEW_INVITE ? (
            <NewInvite busy={busy} start={start} />
          ) : shown.user ? (
            <UserDetails
              key={`${shown.user.id}-${shown.user.name}-${shown.user.email}`}
              u={shown.user}
              iAmOwner={iAmOwner}
              busy={busy}
              act={act}
              close={close}
            />
          ) : shown.request ? (
            <RequestDetails r={shown.request} busy={busy} act={act} close={close} />
          ) : shown.invite ? (
            <InviteDetails i={shown.invite} busy={busy} act={act} close={close} />
          ) : null}
        </section>
      </div>
    </div>
  );
}

function Details({ title, text, badge, children }: { title: string; text?: string; badge?: string | null; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="space-y-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="min-w-0 text-xl font-semibold break-words">{title}</h2>
            {badge && <Badge variant={badge === "Active" ? "default" : "secondary"}>{badge}</Badge>}
          </div>
          {text && <p className="text-sm break-words text-muted-foreground">{text}</p>}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function Facts({ facts }: { facts: [string, string | null | undefined | false][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
      {facts.map(
        ([label, value]) =>
          value && (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-sm break-words">{value}</dd>
            </div>
          )
      )}
    </dl>
  );
}

/** One thing that can be done to an account, with what it does beside it. */
function Control({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4 last:pb-0">
      <div className="min-w-0 flex-1 basis-64">
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {children}
    </div>
  );
}

function UserDetails({ u, iAmOwner, busy, act, close }: { u: AdminUser; iAmOwner: boolean; busy: boolean; act: Act; close: () => void }) {
  const [name, setName] = useState(u.name ?? "");
  const [email, setEmail] = useState(u.email ?? "");
  // The server refuses these too.
  const locked = u.isAdmin && !iAmOwner;
  const changed = name.trim() !== (u.name ?? "") || email.trim() !== (u.email ?? "");
  const waysIn = [u.has_password && "Password", u.email && "Email link", u.has_telegram && "Telegram"].filter(Boolean);
  return (
    <Details title={nameOf(u)} text={contactOf(u)} badge={roleOf(u)}>
      <Facts
        facts={[
          ["Joined", when(u.created_at)],
          ["Last sign-in", u.last_sign_in_at ? when(u.last_sign_in_at) : "Not yet"],
          ["Last day read", u.last_read ? shortDate(fromIso(u.last_read)!, true) : "Nothing logged yet"],
          ["Plan", u.plan ?? "No plan"],
          ["Ways to sign in", waysIn.join(", ")],
          ["Telegram", u.has_telegram && (u.telegram_username ? `@${u.telegram_username}` : "Linked, no username")],
          ["Shown to others as", u.display_name && `${u.display_name}${u.username ? ` (@${u.username})` : ""}`],
          ["Groups", u.groups.join(", ")],
        ]}
      />

      {locked ? (
        <p className="border-t border-foreground/10 pt-6 text-sm text-muted-foreground">Only the owner can change an admin&apos;s account.</p>
      ) : (
        <>
          <form
            className="space-y-4 border-t border-foreground/10 pt-6"
            onSubmit={(e) => {
              e.preventDefault();
              act(() => updateAccount(u.id, { name, email }));
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="user-name">Name</Label>
                <Input id="user-name" value={name} maxLength={80} autoComplete="off" onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="user-email">Email</Label>
                <Input
                  id="user-email"
                  type="email"
                  value={email}
                  maxLength={254}
                  autoComplete="off"
                  disabled={u.isOwner}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            {email.trim() !== (u.email ?? "") && (
              <p className="text-sm text-muted-foreground">Changing the email signs them out everywhere.</p>
            )}
            <Button type="submit" disabled={busy || !changed}>Save</Button>
          </form>

          <div className="divide-y divide-foreground/10 border-t border-foreground/10">
            {!u.last_sign_in_at && u.email && (
              <Control title="Welcome email" text="Sends the account email again, with a sign-in link that works for 7 days.">
                <Button variant="outline" size="sm" disabled={busy} onClick={() => act(() => resendWelcome(u.id))}>
                  Send again
                </Button>
              </Control>
            )}
            <Control
              title="Password reset"
              text={
                u.email
                  ? "Emails a link to sign in and set a new password. It works for 24 hours."
                  : "This account has no email address. Add one to send a link."
              }
            >
              <Button variant="outline" size="sm" disabled={busy || !u.email} onClick={() => act(() => sendPasswordReset(u.id))}>
                Send email
              </Button>
            </Control>
            {!u.isOwner && (
              <>
                {iAmOwner && (
                  <Control
                    title="Admin"
                    text={u.isAdmin ? "Can use every admin page. Only you can change this." : "Gives them every admin page: users, requests, invites, feedback, plans and workflows."}
                  >
                    <ConfirmButton
                      disabled={busy}
                      title={u.isAdmin ? `Remove ${nameOf(u)} as an admin?` : `Make ${nameOf(u)} an admin?`}
                      text={
                        u.isAdmin
                          ? "They lose the admin pages right away. Their own account and reading stay as they are."
                          : "They can see everyone's email and feedback, change or delete accounts, and change what's posted to the group. They can't change your account, another admin's, or who is an admin."
                      }
                      confirm={u.isAdmin ? "Remove" : "Make admin"}
                      onConfirm={() => act(() => setAdmin(u.id, !u.isAdmin))}
                    >
                      {u.isAdmin ? "Remove admin" : "Make admin"}
                    </ConfirmButton>
                  </Control>
                )}
                <Control title="Sign out" text="Ends every session, on all of their devices.">
                  <ConfirmButton
                    disabled={busy}
                    title={`Sign ${nameOf(u)} out?`}
                    text="They need to sign in again on every device. Nothing they logged is lost."
                    confirm="Sign out"
                    onConfirm={() => act(() => signOutUser(u.id))}
                  >
                    Sign out
                  </ConfirmButton>
                </Control>
                {u.has_telegram && u.email && (
                  <Control title="Telegram" text="Removes the link, for when the wrong Telegram account is connected.">
                    <ConfirmButton
                      disabled={busy}
                      title={`Unlink Telegram from ${nameOf(u)}?`}
                      text="They can still sign in by email, and link Telegram again in Settings. Signing in with Telegram before that would create a second account."
                      confirm="Unlink"
                      onConfirm={() => act(() => unlinkUserTelegram(u.id))}
                    >
                      Unlink
                    </ConfirmButton>
                  </Control>
                )}
                <Control title="Delete account" text="Deletes the account and everything they logged, for good.">
                  <ConfirmButton
                    variant="destructive"
                    disabled={busy}
                    title={`Delete ${nameOf(u)}?`}
                    text="Their account and everything they logged are deleted for good."
                    confirm="Delete"
                    onConfirm={() => act(() => deleteUser(u.id), close)}
                  >
                    Delete
                  </ConfirmButton>
                </Control>
              </>
            )}
          </div>
        </>
      )}
    </Details>
  );
}

function RequestDetails({ r, busy, act, close }: { r: AccountRequest; busy: boolean; act: Act; close: () => void }) {
  return (
    <Details title={r.name} text={r.email}>
      <Facts facts={[["Requested", when(r.created_at)]]} />
      {r.message && <p className="text-sm break-words whitespace-pre-line">{r.message}</p>}
      <div className="flex gap-2">
        <Button disabled={busy} onClick={() => act(() => decide(r.id, true), close)}>Approve</Button>
        <Button variant="outline" disabled={busy} onClick={() => act(() => decide(r.id, false), close)}>Deny</Button>
      </div>
    </Details>
  );
}

function InviteDetails({ i, busy, act, close }: { i: Invite; busy: boolean; act: Act; close: () => void }) {
  const status = inviteStatus(i);
  const active = status === "Active";
  return (
    <Details
      title={i.email ?? "Open invite"}
      text={i.email ? "Only this address can sign up with it." : "Works for any email address, once."}
      badge={status}
    >
      <Facts
        facts={[
          ["Created", when(i.created_at)],
          ["Expires", i.expires_at ? when(i.expires_at) : "Never"],
          ["Used", i.used_at && `${when(i.used_at)}${i.used_email ? ` by ${i.used_email}` : ""}`],
          ["Note", i.note],
        ]}
      />
      <div className="flex flex-wrap gap-2">
        {active && (
          <Button size="sm" onClick={() => copyInvite(i.token, "Link copied")}>
            <Copy /> Copy link
          </Button>
        )}
        <ConfirmButton
          disabled={busy}
          title="Remove this invite?"
          text={active ? "The link stops working." : "It goes from this list for good."}
          confirm="Remove"
          onConfirm={() =>
            act(async () => {
              await revokeInvite(i.id);
              return { ok: true, message: "Invite removed" };
            }, close)
          }
        >
          Remove
        </ConfirmButton>
      </div>
    </Details>
  );
}

function NewInvite({ busy, start }: { busy: boolean; start: (fn: () => Promise<void>) => void }) {
  const router = useRouter();
  const [forOne, setForOne] = useState(true);
  const [email, setEmail] = useState("");
  const [days, setDays] = useState("7");
  const [note, setNote] = useState("");
  const create = () =>
    start(async () => {
      try {
        const made = await createInvite({
          email: forOne ? email.trim() : null,
          expiresInDays: Number(days) || null,
          note: note.trim() || null,
        });
        await copyInvite(made.token, "Invite created and link copied");
        router.refresh();
        open(made.id);
      } catch (e) {
        toast.error((e as Error).message);
      }
    });
  return (
    <Details title="Invite someone" text="Creates a link that works once. Send it to them yourself.">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          create();
        }}
      >
        <div className="flex flex-wrap gap-2">
          <Pill on={forOne} onClick={() => setForOne(true)}>One email address</Pill>
          <Pill on={!forOne} onClick={() => setForOne(false)}>Any email address</Pill>
        </div>
        {forOne && (
          <div className="grid gap-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="invite-expiry">Expires</Label>
            <Select value={days} onValueChange={(v) => v && setDays(v)}>
              <SelectTrigger id="invite-expiry" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["1", "7", "30", "0"].map((d) => (
                  <SelectItem key={d} value={d}>{EXPIRY[d as keyof typeof EXPIRY]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="invite-note">Note (optional)</Label>
            <Input id="invite-note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create invite"}</Button>
      </form>
    </Details>
  );
}
