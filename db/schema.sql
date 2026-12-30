-- Bible Tracker schema — plain Postgres 17, no Supabase.
-- Applied once at first bring-up:
--   docker exec -i bible-db psql -U bible -d bible < db/schema.sql
-- Consolidates the old supabase/migrations/001–009 with auth.users replaced
-- by a local users table. Access control lives in the app's API layer (every
-- query filters by the session user id) — no RLS.

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique,                                         -- NULL = made by signing in with Telegram
  password_hash text,                                        -- NULL = signs in by emailed link or Telegram
  name text,
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz,
  -- Older sessions stop working (password change, sign out everywhere).
  sessions_valid_from timestamptz not null default '-infinity',
  is_admin boolean not null default false                    -- made one by the owner (ADMIN_EMAIL)
);

create unique index if not exists users_email_lower_idx on users (lower(email));

create table if not exists log_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  date date not null default current_date,
  start_verse_id integer not null,
  end_verse_id integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists log_entries_user_id_idx on log_entries(user_id);
create index if not exists log_entries_date_idx on log_entries(date);
create index if not exists log_entries_user_date_idx on log_entries(user_id, date);

create table if not exists user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null unique,
  daily_verse_count_goal integer not null default 86,
  look_back_date date,
  preferred_bible_version text default 'NASB2020',
  preferred_bible_app text default 'BIBLETRACKER',
  reader_translation text,                                   -- for our own reader; NULL = not picked
  start_page text default 'today',
  theme text default 'system',
  goal_end_date date,
  guide_done boolean not null default false,
  display_name text,                                         -- NULL = hasn't set up sharing
  username text constraint user_settings_username_format check (username ~ '^[a-z][a-z0-9_]{2,19}$'),
  findable boolean not null default false,
  share_chapters boolean not null default false,             -- no longer used: chapters are always shared
  show_telegram boolean not null default false,              -- to friends and groups
  telegram_notify boolean not null default false,            -- messages from Bible Bot
  reminder_time text constraint user_settings_reminder_time_format check (reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'), -- NULL = no daily reminder
  reminder_sent date,                                        -- their day it last went out
  notify_prefs jsonb,                                        -- kinds of notification turned on or off, per place
  timezone text,                                             -- decides when their day starts
  dashboard jsonb,                                           -- order and hidden cards on Today
  teo_view boolean not null default false,                   -- Teo's version instead of the simple one
  notifications_seen_at timestamptz,
  -- Color customization (HSL format: "220 70% 50%")
  primary_light text,
  accent_light text,
  chart_light text,
  primary_dark text,
  accent_dark text,
  chart_dark text,
  -- Beam background settings
  beam_color_light text,
  beam_color_dark text,
  beam_width real,
  beam_height real,
  beam_count integer,
  beam_speed real,
  beam_noise_intensity real,
  beam_noise_scale real,
  beam_rotation real,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists user_settings_username_idx on user_settings (username);
-- NOTE: the CHECK constraints from old migration 005 are intentionally
-- absent — they were never applied to production and live data violates
-- them (e.g. beam_noise_intensity 1.25 > the constraint's max of 1).

create table if not exists telegram_identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null unique,
  telegram_id text not null unique,                          -- different for every app
  chat_user_id text,                                         -- the id bots know them by
  telegram_username text,
  first_name text,
  last_name text,
  photo_url text,
  created_at timestamptz not null default now()
);

create index if not exists telegram_identities_user_id_idx on telegram_identities(user_id);
create index if not exists telegram_identities_telegram_id_idx on telegram_identities(telegram_id);

create table if not exists invites (
  id uuid primary key default gen_random_uuid(),
  token text unique not null,
  email text,                                                -- NULL = open invite
  created_by uuid references users(id) on delete cascade not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,                                    -- NULL = never expires
  used_at timestamptz,
  used_by uuid references users(id) on delete set null,
  used_email text,
  note text
);

create index if not exists invites_token_idx on invites(token);
create index if not exists invites_created_by_idx on invites(created_by);

create table if not exists account_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text,
  plan text,                                                 -- chosen before asking, as in a share link
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index if not exists account_requests_one_pending_idx
  on account_requests (lower(email)) where status = 'pending';

-- Only the SHA-256 of the emailed token is stored.
create table if not exists login_tokens (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists login_tokens_user_idx on login_tokens (user_id, created_at);

-- One small row per user. The daily schedule is computed from config, and what
-- has been read comes from log_entries, so neither is stored here.
create table if not exists reading_plans (
  user_id uuid primary key references users(id) on delete cascade,
  config jsonb not null,
  queue jsonb not null default '[]',                         -- plans lined up after it, soonest first
  updated_at timestamptz not null default now()
);

-- The group's plans. Saved plans point at these ids, so a plan is turned off,
-- never deleted, and its length never changes.
create table if not exists challenge_plans (
  id text primary key check (id ~ '^[a-z0-9]{1,12}$'),
  name text not null check (length(name) between 1 and 30),
  months smallint not null check (months in (1, 2, 3, 4, 6, 12)),
  position integer not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists challenge_plans_name_idx on challenge_plans (lower(name));
insert into challenge_plans (id, name, months, position) values
  ('60', '60 Day', 2, 1), ('90', '90 Day', 3, 2), ('120', '120 Day', 4, 3),
  ('bi', 'Biannual', 6, 4), ('yr', 'Annual', 12, 5)
  on conflict do nothing;

create table if not exists workflows (
  key text primary key,
  enabled boolean not null default false,
  enabled_at timestamptz,
  config jsonb not null default '{}',
  state jsonb not null default '{}'
);
insert into workflows (key) values ('challenge-poll'), ('advent-readings')
  on conflict (key) do nothing;

-- (workflow_key, slot) is what stops a scheduled post going out twice.
create table if not exists workflow_runs (
  id bigint generated always as identity primary key,
  workflow_key text not null references workflows(key) on delete cascade,
  slot text not null,
  status text not null default 'running' check (status in ('running', 'ok', 'skipped', 'failed')),
  detail text,
  started_at timestamptz not null default now(),
  unique (workflow_key, slot)
);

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

-- Feedback sent from the app. Also sent on Telegram.
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  -- Kept when the account goes.
  user_id uuid references users(id) on delete set null,
  sender_name text,                                          -- typed by someone without an account
  kind text not null check (kind in ('general', 'idea', 'bug', 'resource')),
  message text not null,
  page text not null,
  -- No longer written.
  issue_url text,
  created_at timestamptz not null default now(),
  -- The admin's answer, shown to whoever sent it.
  reply text,
  replied_at timestamptz
);
create index if not exists feedback_user_idx on feedback (user_id);

-- Devices that get notifications.
create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  seen_at timestamptz not null default now()                 -- last time the app was open there, signed in
);
create index if not exists push_subscriptions_user_idx on push_subscriptions (user_id);
-- One row, made by the app the first time it's needed. Changing it silently
-- turns notifications off everywhere.
create table if not exists push_keys (
  id boolean primary key default true check (id),
  public_key text not null,
  private_key text not null
);
-- The address someone's calendar app reads their plan from.
create table if not exists calendar_feeds (
  user_id uuid primary key references users(id) on delete cascade,
  token text not null unique,
  created_at timestamptz not null default now()
);

-- updated_at maintenance
create or replace function handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists log_entries_updated_at on log_entries;
create trigger log_entries_updated_at
  before update on log_entries
  for each row execute function handle_updated_at();

drop trigger if exists user_settings_updated_at on user_settings;
create trigger user_settings_updated_at
  before update on user_settings
  for each row execute function handle_updated_at();
