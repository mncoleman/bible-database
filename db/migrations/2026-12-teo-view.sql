-- Teo's version of the app, off until someone turns it on in Settings.
alter table user_settings add column if not exists teo_view boolean not null default false;
