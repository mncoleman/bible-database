-- Notifications on a device, and each person's private calendar address.
-- Safe to run more than once. Apply before deploying the code that uses it.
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
create table if not exists calendar_feeds (
  user_id uuid primary key references users(id) on delete cascade,
  token text not null unique,
  created_at timestamptz not null default now()
);
