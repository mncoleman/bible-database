-- The translation our own reader opens in. Null until someone picks one.
alter table user_settings add column if not exists reader_translation text;
