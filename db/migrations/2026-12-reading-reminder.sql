-- A daily message from Bible Bot with the day's reading. Off until someone picks a time.
alter table user_settings add column if not exists reminder_time text
  constraint user_settings_reminder_time_format check (reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
alter table user_settings add column if not exists reminder_sent date;
