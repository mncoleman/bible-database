-- The plan someone chose before asking for an account, as in a share link.
-- Safe to run more than once. Apply before deploying the code that uses it.
alter table account_requests add column if not exists plan text;
