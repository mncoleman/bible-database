-- Sessions that began before this moment no longer work. Set when a password
-- changes or someone signs out of all devices.
alter table users add column if not exists sessions_valid_from timestamptz not null default '-infinity';
