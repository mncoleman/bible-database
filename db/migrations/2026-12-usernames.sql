-- A unique public name, so two people called the same thing can be told apart.
-- Accounts are still tied together by users.id, so it can be changed freely.
begin;
alter table user_settings add column if not exists username text
  constraint user_settings_username_format check (username ~ '^[a-z][a-z0-9_]{2,19}$');
create unique index if not exists user_settings_username_idx on user_settings (username);

-- One at a time, so a number added to one name can't clash with another.
do $$
declare
  r record;
  base text;
  n int;
begin
  for r in select user_id, display_name from user_settings
           where display_name is not null and username is null order by user_id loop
    base := lower(regexp_replace(r.display_name, '[^A-Za-z0-9]', '', 'g'));
    base := case when base ~ '^[a-z][a-z0-9]{2,}$' then left(base, 16) else 'reader' end;
    n := 1;
    while exists (select 1 from user_settings where username = base || case when n > 1 then n::text else '' end) loop
      n := n + 1;
    end loop;
    update user_settings set username = base || case when n > 1 then n::text else '' end where user_id = r.user_id;
  end loop;
end $$;

-- New accounts open chapters in the site's own reader. Existing choices stay.
alter table user_settings alter column preferred_bible_app set default 'BIBLETRACKER';
commit;
