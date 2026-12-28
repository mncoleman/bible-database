-- Bible Resources and Tracker: account requests, emailed sign-in links, saved reading plans
-- and server-side workflows. Safe to run more than once.
begin;

-- Accounts approved from a request have no password until the user sets one.
alter table users alter column password_hash drop not null;
-- Accounts made by signing in with Telegram have no email either.
alter table users alter column email drop not null;
alter table users add column if not exists name text;

create table if not exists account_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text,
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
  updated_at timestamptz not null default now()
);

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

commit;
