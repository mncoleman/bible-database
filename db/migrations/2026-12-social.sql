-- Friends, groups, and a Today page people can arrange.
-- Safe to run more than once. Apply before deploying the code that uses it.
begin;

alter table user_settings
  add column if not exists display_name text,
  add column if not exists findable boolean not null default false,
  add column if not exists share_chapters boolean not null default false,
  add column if not exists timezone text,
  add column if not exists dashboard jsonb,
  add column if not exists notifications_seen_at timestamptz;

-- The id bots know someone by. telegram_id is only for signing in here.
alter table telegram_identities add column if not exists chat_user_id text;

-- One row per pair, smaller id first. A declined request keeps its row, so the
-- same person can't ask again; the one who declined still can.
create table if not exists friendships (
  user_a uuid not null references users(id) on delete cascade,
  user_b uuid not null references users(id) on delete cascade,
  requested_by uuid not null references users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_a, user_b),
  check (user_a < user_b)
);
alter table friendships add column if not exists accepted_at timestamptz;
create index if not exists friendships_user_b_idx on friendships (user_b);

-- Works once. Only the SHA-256 of the token is stored.
create table if not exists friend_invites (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists friend_invites_user_idx on friend_invites (user_id);

create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid references users(id) on delete set null,     -- NULL for the challenge group
  is_challenge boolean not null default false,
  invite_token text unique,                                  -- the owner can see and replace it
  created_at timestamptz not null default now()
);
create unique index if not exists groups_one_challenge_idx on groups (is_challenge) where is_challenge;
insert into groups (name, is_challenge) values ('The Bible Reading Challenge', true)
  on conflict do nothing;

create table if not exists group_members (
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on group_members (user_id);

-- Runs however someone goes: leaving, being removed, or their account being
-- deleted. An empty group is deleted, and an ownerless one goes to whoever has
-- been in it longest.
create or replace function handle_group_member_gone()
returns trigger as $$
declare
  g groups%rowtype;
  heir uuid;
begin
  select * into g from groups where id = old.group_id for update;
  if not found or g.is_challenge then
    return null;
  end if;
  select user_id into heir from group_members
    where group_id = g.id order by joined_at, user_id limit 1;
  if heir is null then
    delete from groups where id = g.id;
  elsif g.owner_id is null or g.owner_id = old.user_id then
    update groups set owner_id = heir where id = g.id;
  end if;
  return null;
end;
$$ language plpgsql;

drop trigger if exists group_members_gone on group_members;
create trigger group_members_gone
  after delete on group_members
  for each row execute function handle_group_member_gone();

commit;
