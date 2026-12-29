-- Which notifications someone wants, in the app and on Telegram. Null is the usual ones.
alter table user_settings add column if not exists notify_prefs jsonb;
