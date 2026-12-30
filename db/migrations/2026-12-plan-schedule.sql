-- Plans lined up after the one they're on, soonest first. Each takes over on
-- its start date. Safe to run more than once. Apply before deploying.
alter table reading_plans add column if not exists queue jsonb not null default '[]';
