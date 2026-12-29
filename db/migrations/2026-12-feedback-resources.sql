-- Suggested resources are kept with the feedback. People without an account can
-- send them, so the name they typed is stored too.
-- Safe to run more than once. Apply before deploying the code that uses it.
begin;
alter table feedback add column if not exists sender_name text;
alter table feedback drop constraint if exists feedback_kind_check;
alter table feedback add constraint feedback_kind_check check (kind in ('general', 'idea', 'bug', 'resource'));
commit;
