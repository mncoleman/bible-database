-- The group's plans, managed at /settings/plans. Safe to run more than once.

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
