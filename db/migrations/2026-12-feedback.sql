-- Feedback sent from the app. Also filed as a GitHub issue and sent on Telegram.
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  -- Kept when the account goes.
  user_id uuid references users(id) on delete set null,
  kind text not null check (kind in ('general', 'idea', 'bug')),
  message text not null,
  page text not null,
  issue_url text,
  created_at timestamptz not null default now()
);
create index if not exists feedback_user_idx on feedback (user_id);
