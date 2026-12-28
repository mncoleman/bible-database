-- The admin's answer to someone's feedback. Shown to them in the app.
alter table feedback add column if not exists reply text;
alter table feedback add column if not exists replied_at timestamptz;
