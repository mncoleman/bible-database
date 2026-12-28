-- Both are off until someone turns them on.
alter table user_settings add column if not exists telegram_notify boolean not null default false;
alter table user_settings add column if not exists show_telegram boolean not null default false;
