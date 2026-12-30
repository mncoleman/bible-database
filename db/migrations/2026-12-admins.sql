-- Admins besides the owner, who is set by ADMIN_EMAIL. Only the owner changes this.
alter table users add column if not exists is_admin boolean not null default false;
