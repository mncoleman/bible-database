import "server-only";
import { createHash, randomBytes } from "crypto";
import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import Bible from "@/lib/bible/bible";
import { countsFrom, storedConfig, toIso } from "@/lib/plan/plan";
import { readingStatus, todayIn } from "@/lib/plan/status";
import { loadPlans } from "@/lib/plan/store";
import { cleanText } from "@/lib/public-forms";
import { rateLimit } from "@/lib/rate-limit";
import { tally } from "@/lib/social/tally";
import type { GroupDetail, GroupSummary, InvitePreview, Listed, Named, Notice, PeoplePage, Person, Social } from "@/lib/social/types";
import { USERNAME, USERNAME_RULE, usernameFrom } from "@/lib/social/username";
import { keepUsernamesFresh, refreshTelegramUsername, tell } from "@/lib/telegram-user";

// Nothing here may select an email address, or a Telegram username without
// checking show_telegram: what these functions return is shown to other people.

export class SocialError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const GROUP_MAX = 200;
// Newest entries read per person. One person's huge log must not slow everyone.
const ENTRIES_MAX = 5000;
const OWNED_MAX = 10;
const INVITE_DAYS = 14;
const newToken = () => randomBytes(24).toString("base64url");
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const pair = (a: string, b: string) => (a < b ? [a, b] : [b, a]);

/* ---------- people ---------- */

/** Progress for these people. Callers decide who may be asked about. */
async function peopleById(ids: string[]): Promise<Person[]> {
  if (!ids.length) return [];
  await loadPlans();
  const { rows: people } = await db.query<{
    id: string;
    name: string;
    username: string | null;
    timezone: string | null;
    telegram: string | null;
    look_back_date: string | null;
    config: unknown;
  }>(
    `select u.id, s.display_name as name, s.username, s.timezone, s.look_back_date, p.config,
            case when s.show_telegram then t.telegram_username end as telegram
     from users u
     join user_settings s on s.user_id = u.id
     left join reading_plans p on p.user_id = u.id
     left join telegram_identities t on t.user_id = u.id
     where u.id = any($1::uuid[]) and s.display_name is not null`,
    [ids]
  );
  keepUsernamesFresh(people.filter((p) => p.telegram).map((p) => p.id));
  const since = people.map((p) => {
    const config = storedConfig(p.config);
    return config ? toIso(countsFrom(config)) : (p.look_back_date ?? "-infinity");
  });
  const { rows: log } = await db.query<{
    user_id: string;
    date: string;
    start_verse_id: number;
    end_verse_id: number;
  }>(
    // From the start of their plan (or the date they count from), and always
    // back to the last day they read.
    `select l.user_id, l.date, l.start_verse_id, l.end_verse_id
     from unnest($1::uuid[], $2::date[]) as p(user_id, since)
     cross join lateral (select max(date) as last from log_entries where user_id = p.user_id) m
     cross join lateral (
       select * from log_entries e
       where e.user_id = p.user_id and e.date >= least(p.since, m.last, current_date - 7)
       order by e.date desc limit ${ENTRIES_MAX}
     ) l`,
    [people.map((p) => p.id), since]
  );
  const entries = Map.groupBy(log, (e) => e.user_id);

  return people
    .flatMap((p) => {
      try {
        const mine = entries.get(p.id) ?? [];
        const today = todayIn(p.timezone);
        const status = readingStatus(p.config, mine, p.look_back_date, today);
        return {
          id: p.id,
          name: p.name,
          username: p.username,
          telegram: p.telegram,
          ...status,
          readToday: status.lastRead === toIso(today),
          chapters: recent(mine, today),
        };
      } catch (e) {
        // One person's odd data must not hide everyone else.
        console.error("[social] could not work out progress", e instanceof Error ? e.message : e);
        return [];
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

function recent(entries: { date: string; start_verse_id: number; end_verse_id: number }[], today: number) {
  const from = toIso(today - 6);
  const to = toIso(today);
  const days = Map.groupBy(
    entries.filter((e) => e.date >= from && e.date <= to),
    (e) => e.date
  );
  return [...days]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, list]) => ({
      date,
      text: Bible.consolidateRanges(list.map((e) => ({ startVerseId: e.start_verse_id, endVerseId: e.end_verse_id })))
        .slice(0, 50)
        .map((r) => Bible.displayVerseRange(r.startVerseId, r.endVerseId))
        .join(", "),
    }));
}

/** What Bible Bot needs to fetch someone's picture, if `me` can see their name:
 *  themselves, a friend or request, a shared group, or a public profile. */
export async function photoChatId(me: string, id: string): Promise<string | null> {
  const { rows } = await db.query<{ chat: string | null }>(
    `select t.chat_user_id as chat
     from telegram_identities t join user_settings s on s.user_id = t.user_id
     where t.user_id = $2 and s.display_name is not null and (
       t.user_id = $1 or s.findable
       or exists (select 1 from friendships f where $1 in (f.user_a, f.user_b) and $2 in (f.user_a, f.user_b)
                  and (f.status <> 'declined' or f.requested_by = $1))
       or exists (select 1 from group_members a join group_members b on b.group_id = a.group_id
                  where a.user_id = $1 and b.user_id = $2))`,
    [me, id]
  );
  return rows[0]?.chat ?? null;
}

const summarize = (g: { id: string; name: string; is_challenge: boolean }, people: Person[]): GroupSummary => ({
  id: g.id,
  name: g.name,
  isChallenge: g.is_challenge,
  ...tally(people),
});

/* ---------- reading ---------- */

const named = ({ id, name, username }: Named): Named => ({ id, name, username });

export async function getSocial(me: string): Promise<Social | null> {
  const { rows } = await db.query<{
    account_name: string | null;
    display_name: string | null;
    findable: boolean | null;
    show_telegram: boolean | null;
    has_telegram: boolean;
    username: string | null;
  }>(
    `select case when not exists (select 1 from telegram_identities t
                where t.user_id = u.id and t.telegram_username = u.name) then u.name end as account_name, s.display_name, s.username, s.findable, s.show_telegram,
            exists (select 1 from telegram_identities t where t.user_id = u.id and t.telegram_username is not null) as has_telegram
     from users u left join user_settings s on s.user_id = u.id where u.id = $1`,
    [me]
  );
  // A session outlives a deleted account.
  if (!rows[0]) return null;
  const r = rows[0];

  const [{ rows: links }, { rows: memberships }, { rows: challenge }] = await Promise.all([
    db.query<Named & { status: string; requested_by: string }>(
      `select u.id, s.display_name as name, s.username, f.status, f.requested_by
       from friendships f
       join users u on u.id = case when f.user_a = $1 then f.user_b else f.user_a end
       join user_settings s on s.user_id = u.id and s.display_name is not null
       where $1 in (f.user_a, f.user_b)
       order by s.display_name`,
      [me]
    ),
    db.query<{ id: string; name: string; is_challenge: boolean; people: string[] }>(
      `select g.id, g.name, g.is_challenge, array_agg(o.user_id::text) as people
       from group_members m
       join groups g on g.id = m.group_id
       join group_members o on o.group_id = g.id
       where m.user_id = $1
       group by g.id order by g.is_challenge desc, g.name`,
      [me]
    ),
    db.query<{ id: string; name: string }>("select id, name from groups where is_challenge"),
  ]);

  const friends = links.filter((l) => l.status === "accepted").map((l) => l.id);
  const all = await peopleById([...new Set([...friends, ...memberships.flatMap((g) => g.people)])]);
  const isFriend = new Set(friends);

  return {
    profile: {
      name: r.display_name,
      suggestedName: cleanName(r.account_name),
      username: r.username,
      findable: r.findable ?? false,
      showTelegram: (r.show_telegram ?? false) && r.has_telegram,
      hasTelegram: r.has_telegram,
    },
    friends: all.filter((p) => isFriend.has(p.id)),
    requests: links.filter((l) => l.status === "pending" && l.requested_by !== me).map(named),
    // A declined request looks the same as one nobody has answered.
    sent: links.filter((l) => l.status !== "accepted" && l.requested_by === me).map(named),
    groups: memberships.map((g) => {
      const inGroup = new Set(g.people);
      return summarize(g, all.filter((p) => inGroup.has(p.id)));
    }),
    challenge: memberships.some((g) => g.is_challenge) ? null : (challenge[0] ?? null),
  };
}

export async function getGroup(me: string, id: string, isAdmin: boolean): Promise<GroupDetail | null> {
  const { rows } = await db.query<{
    id: string;
    name: string;
    is_challenge: boolean;
    owner_id: string | null;
    invite_token: string | null;
    people: string[];
  }>(
    `select g.id, g.name, g.is_challenge, g.owner_id, g.invite_token, array_agg(o.user_id::text) as people
     from groups g
     join group_members m on m.group_id = g.id and m.user_id = $1
     join group_members o on o.group_id = g.id
     where g.id = $2 group by g.id`,
    [me, id]
  );
  const g = rows[0];
  if (!g) return null;
  const [people, { rows: links }] = await Promise.all([
    peopleById(g.people),
    // A declined request still looks sent to whoever asked, and like nothing to
    // whoever declined it.
    db.query<{ other: string; link: "friend" | "sent" | "received" }>(
      `select case when user_a = $1 then user_b else user_a end as other,
              case when status = 'accepted' then 'friend' when requested_by = $1 then 'sent' else 'received' end as link
       from friendships
       where $1 in (user_a, user_b) and (status <> 'declined' or requested_by = $1)
         and case when user_a = $1 then user_b else user_a end = any($2::uuid[])`,
      [me, g.people]
    ),
  ]);
  const isOwner = g.owner_id === me;
  return {
    ...summarize(g, people),
    people,
    links: Object.fromEntries(links.map((l) => [l.other, l.link])),
    me,
    isOwner,
    canRemove: isOwner || (g.is_challenge && isAdmin),
    inviteToken: isOwner ? g.invite_token : null,
  };
}

/* ---------- notifications ---------- */

/** Worked out from what's already stored, so there's nothing to keep in step:
 *  someone who unfriends or leaves disappears from here too. */
export async function getNotices(me: string): Promise<Notice[]> {
  const { rows } = await db.query<Omit<Notice, "group"> & { group_id: string | null; group_name: string | null }>(
    `with n as (
       select 'request' as kind, f.requested_by as who, null::uuid as group_id, f.created_at as at
       from friendships f
       where $1 in (f.user_a, f.user_b) and f.status = 'pending' and f.requested_by <> $1
       union all
       select 'accepted', case when f.user_a = $1 then f.user_b else f.user_a end, null, f.accepted_at
       from friendships f
       where $1 in (f.user_a, f.user_b) and f.status = 'accepted' and f.requested_by = $1
         and f.accepted_at > now() - interval '30 days'
       union all
       select 'joined', m.user_id, g.id, m.joined_at
       from groups g join group_members m on m.group_id = g.id
       where g.owner_id = $1 and m.user_id <> $1 and m.joined_at > now() - interval '30 days'
       union all
       select 'reply', id, null, replied_at from feedback
       where user_id = $1 and replied_at > now() - interval '30 days'
     )
     select concat_ws('-', n.kind, n.who, n.group_id) as id, n.kind,
            case when n.kind = 'reply' then n.who::text else s.display_name end as name, n.group_id, g.name as group_name, n.at,
            n.at > coalesce((select notifications_seen_at from user_settings where user_id = $1), '-infinity') as "isNew"
     from n left join user_settings s on s.user_id = n.who and n.kind <> 'reply'
     left join groups g on g.id = n.group_id
     where n.kind = 'reply' or s.display_name is not null
     order by n.at desc limit 20`,
    [me]
  );
  return rows.map(({ group_id, group_name, ...n }) => ({
    ...n,
    group: group_id ? { id: group_id, name: group_name! } : null,
  }));
}

/** `newest` is the latest one they were shown, so one that arrived since still
 *  counts as new. */
export async function markSeen(me: string, newest: unknown) {
  const at = typeof newest === "string" ? new Date(newest) : null;
  if (!at || Number.isNaN(at.getTime())) throw new SocialError("Invalid request");
  await db.query(
    `insert into user_settings (user_id, notifications_seen_at) values ($1, least(now(), $2::timestamptz + interval '1 millisecond'))
     on conflict (user_id) do update set
       notifications_seen_at = greatest(user_settings.notifications_seen_at, excluded.notifications_seen_at)`,
    [me, at]
  );
}

/* ---------- profile ---------- */

export function cleanName(v: unknown): string {
  // Blank-looking letters and piled-up accents could make a name unreadable.
  const name = cleanText(typeof v === "string" ? v.normalize("NFKC") : v, 40)
    .replace(/[\p{C}\u115f\u1160\u2800\u3164\uffa0]/gu, "")
    .replace(/(\p{M}{3})\p{M}+/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return name.includes("@") || !/[\p{L}\p{N}]/u.test(name) ? "" : name;
}

/** The switch on its own, for someone who already has a profile. */
export async function setVisibility(me: string, isPublic: unknown) {
  await db.query("update user_settings set findable = $2 where user_id = $1", [me, isPublic === true]);
}

export async function saveProfile(me: string, v: { name: unknown; username: unknown; findable: unknown; showTelegram: unknown }) {
  const name = cleanName(v.name);
  if (name.length < 2) throw new SocialError("Enter the name you want others to see, not an email address.");
  const username = typeof v.username === "string" ? v.username.trim().replace(/^@/, "").toLowerCase() : "";
  if (username && !USERNAME.test(username)) throw new SocialError(`That username won't work. ${USERNAME_RULE}`);
  // Many people have no Telegram username. That must never stop them from
  // saving a profile or joining a group.
  const showTelegram = v.showTelegram === true && !!(await refreshTelegramUsername(me));
  try {
    await db.query(
      // Left blank, they keep the one they have.
      `insert into user_settings (user_id, display_name, findable, username, show_telegram) values ($1, $2, $3, $4, $6)
       on conflict (user_id) do update set
         display_name = excluded.display_name, findable = excluded.findable,
         show_telegram = excluded.show_telegram,
         username = case when $5 then excluded.username else coalesce(user_settings.username, excluded.username) end`,
      [me, name, v.findable === true, username || (await freeUsername(usernameFrom(name))), !!username, showTelegram]
    );
  } catch (e) {
    if ((e as { constraint?: string }).constraint === "user_settings_username_idx") {
      throw new SocialError("That username is taken. Try another.", 409);
    }
    throw e;
  }
}

export async function checkUsername(me: string, v: unknown): Promise<{ free: boolean; suggestion: string }> {
  if (typeof v !== "string" || !USERNAME.test(v)) throw new SocialError(USERNAME_RULE);
  const { rows } = await db.query("select 1 from user_settings where username = $1 and user_id <> $2", [v, me]);
  return rows[0] ? { free: false, suggestion: await freeUsername(v.slice(0, 16)) } : { free: true, suggestion: v };
}

/** `base` must already be a valid username. */
async function freeUsername(base: string) {
  const { rows } = await db.query<{ username: string }>(
    "select username from user_settings where username ~ ('^' || $1 || '[0-9]*$')",
    [base]
  );
  const taken = new Set(rows.map((r) => r.username));
  for (let n = 1; ; n++) {
    const next = n === 1 ? base : `${base}${n}`;
    if (!taken.has(next)) return next;
  }
}

/** Everything that shows someone to others needs a name they picked. */
export async function requireProfile(me: string) {
  const { rows } = await db.query("select 1 from user_settings where user_id = $1 and display_name is not null", [me]);
  if (!rows[0]) throw new SocialError("Choose the name others will see first.");
}

const myName = async (me: string) =>
  (await db.query<{ name: string }>("select display_name as name from user_settings where user_id = $1", [me])).rows[0].name;

const tellFriends = async (me: string, other: string) =>
  tell(other, "accepted", `You and ${await myName(me)} are now friends`, { text: "See friends", path: "/friends" });

/* ---------- friends ---------- */

export async function search(me: string, q: unknown): Promise<Named[]> {
  const text = cleanText(typeof q === "string" ? q.normalize("NFKC") : q, 40).replace(/^@/, "");
  if (text.length < 3) throw new SocialError("Type at least three letters.");
  const { rows } = await db.query<Named>(
    `select u.id, s.display_name as name, s.username from user_settings s join users u on u.id = s.user_id
     where s.findable and (s.display_name ilike $2 or s.username ilike $2) and u.id <> $1
       and not exists (select 1 from friendships f
         where f.user_a = least(u.id, $1::uuid) and f.user_b = greatest(u.id, $1::uuid)
           and (f.status = 'accepted' or f.requested_by = $1))
     order by s.display_name limit 10`,
    [me, `%${text.replace(/[\\%_]/g, "\\$&")}%`]
  );
  return rows;
}

const PAGE = 50;

/** Everyone who chose to be listed, a page at a time, narrowed by what's typed.
 *  Only what tells people apart: progress needs a friendship or a group. */
export async function people(me: string, q: unknown, skip: unknown): Promise<PeoplePage> {
  const text = cleanText(typeof q === "string" ? q.normalize("NFKC") : "", 40).replace(/^@/, "");
  const offset = Number.isInteger(skip) ? Math.min(Math.max(skip as number, 0), 100_000) : 0;
  const { rows } = await db.query<Listed>(
    // A declined request still looks sent to whoever asked, and like nothing to
    // whoever declined it.
    `select u.id, s.display_name as name, s.username,
            case when f.status = 'accepted' then 'friend' when f.requested_by = $1 then 'sent'
                 when f.status = 'pending' then 'received' end as link
     from user_settings s join users u on u.id = s.user_id
     left join friendships f on f.user_a = least(u.id, $1::uuid) and f.user_b = greatest(u.id, $1::uuid)
     where s.findable and s.display_name is not null and u.id <> $1
       and (s.display_name ilike $2 or s.username ilike $2)
     order by lower(s.display_name), u.id limit ${PAGE + 1} offset $3`,
    [me, `%${text.replace(/[\\%_]/g, "\\$&")}%`, offset]
  );
  return { people: rows.slice(0, PAGE), next: rows.length > PAGE ? offset + PAGE : null };
}

export async function requestFriend(me: string, other: string) {
  // Being in a group together is enough: they already see each other there.
  const { rows } = await db.query(
    `select 1 from user_settings s where s.user_id = $1 and s.display_name is not null
       and (s.findable or exists (
         select 1 from group_members a join group_members b on b.group_id = a.group_id
         where a.user_id = $1 and b.user_id = $2))`,
    [other, me]
  );
  if (!rows[0] || other === me) throw new SocialError("That person can't be added this way. Send them an invite link instead.");
  const [a, b] = pair(me, other);
  // If they had already asked me, asking back is a yes.
  const { rows: made } = await db.query<{ status: string }>(
    `insert into friendships (user_a, user_b, requested_by) values ($1, $2, $3)
     on conflict (user_a, user_b) do update set status = 'accepted', accepted_at = now()
       where friendships.status <> 'accepted' and friendships.requested_by <> $3
     returning status`,
    [a, b, me]
  );
  if (made[0]?.status === "accepted") await tellFriends(me, other);
  else if (made[0]) tell(other, "request", `${await myName(me)} wants to be friends`, { text: "See the request", path: "/friends" });
}

export async function answerFriend(me: string, other: string, accept: boolean) {
  const [a, b] = pair(me, other);
  const { rowCount } = await db.query(
    `update friendships set status = $4, accepted_at = case when $4 = 'accepted' then now() end
     where user_a = $1 and user_b = $2 and requested_by <> $3 and status = 'pending'`,
    [a, b, me, accept ? "accepted" : "declined"]
  );
  if (!rowCount) throw new SocialError("That request is no longer open.");
  if (accept) await tellFriends(me, other);
}

export async function removeFriend(me: string, other: string) {
  const [a, b] = pair(me, other);
  await db.query("delete from friendships where user_a = $1 and user_b = $2 and status = 'accepted'", [a, b]);
}

export async function makeFriendLink(me: string): Promise<string> {
  const token = newToken();
  await db.query("delete from friend_invites where user_id = $1 and expires_at < now()", [me]);
  await db.query(
    "insert into friend_invites (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))",
    [hash(token), me, INVITE_DAYS]
  );
  return token;
}

export async function cancelFriendLinks(me: string) {
  await db.query("delete from friend_invites where user_id = $1 and used_at is null", [me]);
}

/* ---------- invites ---------- */

const GONE = "This invite has expired or was already used. Ask for a new one.";

function readInvite(invite: unknown): { kind: "f" | "g"; token: string } {
  const m = typeof invite === "string" ? /^([fg])\.([\w-]{20,64})$/.exec(invite) : null;
  if (!m) throw new SocialError(GONE, 404);
  return { kind: m[1] as "f" | "g", token: m[2] };
}

export async function previewInvite(me: string, invite: unknown): Promise<InvitePreview> {
  const { kind, token } = readInvite(invite);
  if (kind === "f") {
    const { rows } = await db.query<{ user_id: string; name: string; already: boolean }>(
      `select i.user_id, s.display_name as name, exists (select 1 from friendships f
          where f.user_a = least(i.user_id, $2::uuid) and f.user_b = greatest(i.user_id, $2::uuid)
            and f.status = 'accepted') as already
       from friend_invites i join user_settings s on s.user_id = i.user_id
       where i.token_hash = $1 and s.display_name is not null
         and i.used_at is null and i.expires_at > now()`,
      [hash(token), me]
    );
    if (!rows[0]) throw new SocialError(GONE, 404);
    if (rows[0].user_id === me) throw new SocialError("This is your own invite link. Send it to a friend.");
    return { kind: "friend", name: rows[0].name, already: rows[0].already };
  }
  const { rows } = await db.query<{ id: string; name: string; members: number; already: boolean }>(
    `select g.id, g.name, (select count(*)::int from group_members m where m.group_id = g.id) as members,
        exists (select 1 from group_members m where m.group_id = g.id and m.user_id = $2) as already
     from groups g where g.invite_token = $1`,
    [token, me]
  );
  if (!rows[0]) throw new SocialError(GONE, 404);
  return { kind: "group", ...rows[0] };
}

/** Returns the page to go to next. */
export async function acceptInvite(me: string, invite: unknown): Promise<string> {
  const seen = await previewInvite(me, invite);
  if (seen.already) return seen.kind === "group" ? `/groups/${seen.id}` : "/friends";
  if (seen.kind === "group") {
    await join(me, seen.id, readInvite(invite).token);
    return `/groups/${seen.id}`;
  }
  let friend: string;
  const client = await db.connect();
  try {
    await client.query("begin");
    const { rows } = await client.query<{ user_id: string }>(
      `update friend_invites set used_at = now()
       where token_hash = $1 and used_at is null and expires_at > now() returning user_id`,
      [hash(readInvite(invite).token)]
    );
    if (!rows[0]) throw new SocialError(GONE, 404);
    friend = rows[0].user_id;
    const [a, b] = pair(me, friend);
    await client.query(
      `insert into friendships (user_a, user_b, requested_by, status, accepted_at) values ($1, $2, $3, 'accepted', now())
       on conflict (user_a, user_b) do update
         set status = 'accepted', accepted_at = now(), requested_by = excluded.requested_by`,
      [a, b, rows[0].user_id]
    );
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
  await tellFriends(me, friend);
  return "/friends";
}

/* ---------- groups ---------- */

async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

/** Joining, leaving and removing all lock the group first. The trigger that
 *  tidies up after a leaver does too, so any other order can deadlock. */
const lockGroup = (client: PoolClient, group: string) =>
  client.query<{ name: string; owner_id: string | null; invite_token: string | null }>("select name, owner_id, invite_token from groups where id = $1 for update", [group]);

async function join(me: string, group: string, token?: string) {
  const joined = await transaction(async (client) => {
    // Locked so the limit holds when several people join at once.
    const { rows } = await lockGroup(client, group);
    if (!rows[0]) throw new SocialError("That group no longer exists.", 404);
    // The link may have been replaced since it was looked up.
    if (token && rows[0].invite_token !== token) throw new SocialError(GONE, 404);
    const { rows: n } = await client.query<{ n: number }>(
      "select count(*)::int as n from group_members where group_id = $1",
      [group]
    );
    if (n[0].n >= GROUP_MAX) throw new SocialError("That group is full.");
    const { rowCount } = await client.query(
      "insert into group_members (group_id, user_id) values ($1, $2) on conflict do nothing",
      [group, me]
    );
    return rowCount ? rows[0] : null;
  });
  // Once a day, so leaving and joining over and over stays quiet.
  if (joined?.owner_id && joined.owner_id !== me && rateLimit(`tell-joined:${group}:${me}`, 1, 24 * 3600_000)) {
    tell(joined.owner_id, "joined", `${await myName(me)} joined ${joined.name}`, { text: "See the group", path: `/groups/${group}` });
  }
}

/** Open to every account: each one was already let in, by the Telegram group,
 *  an approved request or an invite. */
export async function joinChallenge(me: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>("select id from groups where is_challenge");
  if (!rows[0]) throw new SocialError("That group no longer exists.", 404);
  await join(me, rows[0].id);
  return rows[0].id;
}

function groupName(v: unknown) {
  const name = cleanText(v, 60).replace(/\s+/g, " ");
  if (name.length < 2) throw new SocialError("Give the group a name.");
  return name;
}

export async function createGroup(me: string, rawName: unknown): Promise<string> {
  const name = groupName(rawName);
  const client = await db.connect();
  try {
    await client.query("begin");
    const { rows: owned } = await client.query<{ n: number }>("select count(*)::int as n from groups where owner_id = $1", [me]);
    if (owned[0].n >= OWNED_MAX) throw new SocialError(`You can run up to ${OWNED_MAX} groups.`);
    const { rows } = await client.query<{ id: string }>(
      "insert into groups (name, owner_id, invite_token) values ($1, $2, $3) returning id",
      [name, me, newToken()]
    );
    await client.query("insert into group_members (group_id, user_id) values ($1, $2)", [rows[0].id, me]);
    await client.query("commit");
    return rows[0].id;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

const mustOwn = (rowCount: number | null) => {
  if (!rowCount) throw new SocialError("Only the person who runs this group can do that.", 403);
};

export async function renameGroup(me: string, group: string, name: unknown) {
  mustOwn((await db.query("update groups set name = $3 where id = $1 and owner_id = $2", [group, me, groupName(name)])).rowCount);
}

export async function resetGroupLink(me: string, group: string) {
  mustOwn((await db.query("update groups set invite_token = $3 where id = $1 and owner_id = $2", [group, me, newToken()])).rowCount);
}

export async function deleteGroup(me: string, group: string) {
  mustOwn((await db.query("delete from groups where id = $1 and owner_id = $2", [group, me])).rowCount);
}

export async function leaveGroup(me: string, group: string) {
  await transaction(async (client) => {
    await lockGroup(client, group);
    await client.query("delete from group_members where group_id = $1 and user_id = $2", [group, me]);
  });
}

export async function removeMember(me: string, group: string, member: string, isAdmin: boolean) {
  if (member === me) throw new SocialError("Use Leave group instead.");
  await transaction(async (client) => {
    // The link changes too, or they could walk straight back in.
    const { rowCount } = await client.query(
      `update groups set invite_token = case when is_challenge then null else $3 end
       where id = $1 and (owner_id = $2 or (is_challenge and $4))`,
      [group, me, newToken(), isAdmin]
    );
    mustOwn(rowCount);
    await client.query("delete from group_members where group_id = $1 and user_id = $2", [group, member]);
  });
}

/** Moves friends and groups when two accounts turn out to be the same person. */
export async function moveSocial(client: PoolClient, from: string, to: string) {
  await client.query(
    `insert into group_members (group_id, user_id, joined_at)
     select group_id, $2, joined_at from group_members where user_id = $1 on conflict do nothing`,
    [from, to]
  );
  await client.query("update groups set owner_id = $2 where owner_id = $1", [from, to]);
  await client.query(
    `insert into friendships (user_a, user_b, requested_by, status, created_at, accepted_at)
     select least(o.other, $2::uuid), greatest(o.other, $2::uuid),
            case when o.requested_by = $1 then $2::uuid else o.requested_by end, o.status, o.created_at, o.accepted_at
     from (select case when user_a = $1 then user_b else user_a end as other, requested_by, status, created_at, accepted_at
           from friendships where $1 in (user_a, user_b)) o
     where o.other <> $2::uuid
     on conflict do nothing`,
    [from, to]
  );
  // Only the names: being found and sharing chapters are chosen per account.
  const { rows } = await client.query<{ display_name: string; username: string | null }>(
    "select display_name, username from user_settings where user_id = $1 and display_name is not null",
    [from]
  );
  if (!rows[0]) return;
  // Let go of the username first, because no two rows may hold the same one.
  await client.query("update user_settings set username = null where user_id = $1", [from]);
  await client.query(
    `insert into user_settings (user_id, display_name, username) values ($1, $2, $3)
     on conflict (user_id) do update set
       display_name = coalesce(user_settings.display_name, excluded.display_name),
       username = coalesce(user_settings.username, excluded.username)`,
    [to, rows[0].display_name, rows[0].username]
  );
}
