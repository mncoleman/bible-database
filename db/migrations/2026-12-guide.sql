-- Whether someone has been through (or skipped) the first-time guide.
-- Safe to run more than once. Apply before deploying the code that uses it.
begin;
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'user_settings' and column_name = 'guide_done'
  ) then
    alter table user_settings add column guide_done boolean not null default false;
    -- People who already log their reading don't need an introduction.
    insert into user_settings (user_id, guide_done)
      select distinct user_id, true from log_entries
      on conflict (user_id) do update set guide_done = true;
  end if;
end $$;
commit;
