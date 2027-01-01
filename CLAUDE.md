# Bible Tracker

Bible reading plans, group resources and a reading tracker. The tracker was ported from mybiblelog-nuxt.

Live at https://bible.mncoleman.com — self-hosted on a single Oracle Cloud ARM instance, no Vercel, no Supabase. The app runs its own auth and talks straight to Postgres. Outside services: Resend (sign-in emails), Cloudflare Turnstile (bot check) and Telegram.

## Tech Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS v4 + shadcn/ui (New York style)
- **Backend:** The app itself — API route handlers + server actions querying Postgres 17 (`pg` pool in `src/lib/db.ts`)
- **Auth:** Self-contained — bcryptjs password hashes + 30-day JWT session cookie (`jose`), Telegram OIDC as second method
- **State:** @tanstack/react-query for server state
- **PWA:** Serwist service worker for offline caching
- **Design:** Liquid Glass design language (Apple-inspired frosted glass), system fonts

## Commands

- `npm run dev` — Start dev server (Turbopack, SW disabled)
- `npm run build` — Production build (webpack, generates service worker)
- `npm run lint` — ESLint

Note: Build uses `--webpack` flag because Serwist requires webpack for SW generation. Do not revert to Turbopack for builds.

## Production infrastructure

Single Oracle Cloud ARM instance (`n8n-arm`, 4 cores / 23 GB RAM / 200 GB disk):

```
Internet (443 TCP+UDP)
      |
Caddy (zstd+gzip compression, HTTP/2 + HTTP/3, auto-SSL)
      |
      \---- everything
              → 127.0.0.1:3001 (Next.js standalone), or :3011 (standby) when that is down
                    |
                    \---- bible-db (postgres:17-alpine, compose network only)
```

Three containers, one compose project: `app` (bible-database-app, port 3001), `app-standby` (bible-database-standby, port 3011, the same image) and `db` (bible-db, postgres:17-alpine, volume `bible_db_data`, reachable only on the compose network as host `db`).

**Server paths:**
- App: `/home/ubuntu/bible-database/` (compose project: app on port 3001 + bible-db)
- Caddyfile: `/etc/caddy/Caddyfile`
- SSH details are not kept here because this repo is public.

**Env file** (`/home/ubuntu/bible-database/.env.production`, gitignored, hand-edited on the server):
- `DATABASE_URL` — `postgresql://bible:<BIBLE_DB_PASSWORD>@db:5432/bible`
- `BIBLE_DB_PASSWORD` — interpolated into the compose db service
- `SESSION_SECRET` — signs the session JWT
- `ADMIN_EMAIL` — optional, overrides the admin account (useful for local testing)
- `BIBLE_BOT_TOKEN`, `TELEGRAM_ADMIN_ID`, `TELEGRAM_WEBHOOK_SECRET` — Bible Bot: account-request buttons, suggestions, workflow posts
- `TELEGRAM_GROUP_ID` — the challenge group; its members get an account by signing in with Telegram (Bible Bot must be an admin there)
- `RESEND_API_KEY`, `EMAIL_FROM` — sign-in emails
- `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` — public forms refuse everything without these
- `WORKFLOWS_ENABLED=1` — runs the scheduler; never set it on a copy with its own database (the standby shares this one, and `workflow_runs` stops double posts)
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_OIDC_CLIENT_SECRET`, `AUTH_STATE_SECRET` — Telegram OIDC

Optional overrides the code also reads: `NEXT_PUBLIC_SITE_URL` (when set, `publicOrigin()` returns it instead of the forwarded host) and `TELEGRAM_OIDC_REDIRECT_URI` (replaces the derived Telegram callback URL). The Dockerfile sets placeholder `DATABASE_URL`/`SESSION_SECRET` for `next build` only — no connection is opened at build time.

## Deployment

GitHub Actions deploys every push to `main` via `.github/workflows/deploy.yml`:

1. rsync repo → ARM server (`/home/ubuntu/bible-database`)
2. `docker compose --env-file .env.production build`
3. `scripts/deploy.sh` on the server: replaces the standby, then the main copy, one at a time, so visitors never see a gap. If the new version does not start, the old one keeps running. Files of older versions stay in `/srv/bible-static` for 30 days for tabs that are still open
4. `curl https://bible.mncoleman.com/login` health check

Secrets in repo settings: `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`. Pushing to `main` is the only deploy path — never edit files directly on the server.

Friends use this site. Old and new code run side by side for a minute during a deploy, and open tabs run old code for longer, so a database change must work with both: add first, remove in a later release. Anything that would interrupt people waits for the night.

## Database

Plain Postgres 17 in the `bible-db` container. Canonical schema: `db/schema.sql`, with dated changes in `db/migrations/` (users, log_entries, user_settings, telegram_identities, invites, account_requests, login_tokens, reading_plans, challenge_plans, workflows, workflow_runs, friendships, friend_invites, groups, group_members, feedback + `handle_updated_at` triggers). `db/migrate-from-supabase.sh` is the historical one-time migration from the old Supabase stack.

`user_settings.guide_done` records that someone finished or skipped the guided start (`/start`: name; on their own with a ready-made plan, one they create or by time, or with the group, which joins it too; reminder; first reading). A first sign-in with Telegram lands there directly, and Today sends anyone else there who has no plan, no reading and hasn't been through it.

The group's plans are rows in `challenge_plans`, managed at `/settings/plans`. `src/lib/plan/plan.ts` holds them in memory: `PlansProvider` fills them in the browser, and server code must `await loadPlans()` before `parseConfig()` or anything else that looks up a plan. Turn a plan off instead of deleting it, and never change its length, because saved plans point at it. The monthly poll and the Advent readings are sent by this app (`src/lib/workflows/`), not n8n or Notion.

No migration runner; schema changes are applied by hand:
```bash
ssh <server> 'docker exec -i bible-db psql -U bible -d bible' < some-migration.sql
```

There is **no RLS and no PostgREST** — every query goes through the app's API routes / server actions, which filter by the session user id (`where user_id = $1`). When adding a new table or route, that per-user filter IS the security boundary; never interpolate values into SQL (parameterized queries only).

Nightly `pg_dumpall` lands in `/home/ubuntu/backups/<stamp>/bible-pg_dumpall.sql.gz` (server-recipe backup.sh) and is pushed encrypted off-site.

## Authentication

All self-contained in `src/lib/auth/`:

- **Sessions** (`session.ts`): 30-day HS256 JWT in the `bt_session` httpOnly cookie, signed with `SESSION_SECRET`. The proxy middleware re-issues tokens older than 24h (sliding renewal) — no refresh-token machinery, PWA-safe.
- **Passwords** (`password.ts`): bcryptjs, cost 10. The migrated GoTrue `$2a$10$` hashes verify as-is — old passwords survived the Supabase removal.
- **Server helpers** (`server.ts`): `getSessionUser()` / `requireUser()` read the cookie via `next/headers`.
- **Login/logout**: `POST /api/auth/login` (dummy-hash compare on unknown email to keep timing flat), `POST /api/auth/logout`.
- **Middleware** (`src/proxy.ts`): verifies the JWT with `jose` only — keep `pg` out of it (see below), redirects pages to `/login`, 401s `/api/*`; `PUBLIC_PATHS` lists what works signed out.

**Telegram OIDC** as a second method, configured via `oauth.telegram.org` (`src/lib/telegram-oidc.ts`). Bot client_id is the numeric prefix of `TELEGRAM_BOT_TOKEN`. Redirect URI is `https://bible.mncoleman.com/api/auth/telegram/callback`. Sign-in mode mints the session JWT directly in the callback; link mode upserts `telegram_identities`.

**Inside Telegram's own browser** the normal sign-in page does nothing, because Telegram ignores its own sign-in link there. `TelegramButton` notices (`TelegramWebviewProxy`), asks the app directly (`src/lib/telegram-in-app.ts`), and posts the ID token to the same callback, which checks it against a nonce in the state cookie. Every Telegram sign-in link must use `TelegramButton`.

**Bible Bot's Mini App** opens the site with `#tgWebAppData=...`. `MiniAppSignIn` posts it to `/api/auth/telegram/mini-app`, which checks Telegram's signature (`src/lib/telegram-mini-app.ts`, signed with `BIBLE_BOT_TOKEN`) and signs in under the same rules (`signInWithTelegram`). It never replaces a session that's already there. It only knows `chat_user_id`, so `telegram_id` holds `chat:<id>` until the normal sign-in is used once (`keepSignInId`).

**There is no open signup.** An account comes from being in the challenge group on Telegram, an approved request, or an invite link:
- **Telegram**: the sign-in callback checks an unknown person against the group (`src/lib/auth/telegram-members.ts`) and creates the account. These have no email or password (`users.email` NULL, `""` in the session), so Telegram can't be unlinked. Check membership with the `id` claim, never `sub`, which is different for every app. Membership is only checked when the account is made.
- `/request-account` → `POST /api/account-requests` (Turnstile + rate limit) → Bible Bot messages the admin with Approve/Deny → `POST /api/telegram/webhook` → `decideRequest()` in `src/lib/account-requests.ts` creates the user and emails a sign-in link. The Users page can do the same.
- Accounts made this way have `password_hash` NULL. Any password check must treat NULL as "no match", never fall through to the dummy hash.
- **Ending sessions**: `getSession()` checks `users.sessions_valid_from` against the token's `auth_time` on every request. A password change or "Sign out everywhere" moves it forward. The proxy only checks the signature, so never rely on it alone for data.
- **Emailed links** (`src/lib/auth/login-links.ts`): single use, SHA-256 stored, token after the `#`. `/sign-in` needs a tap because mail scanners open links. "Forgot password" is the same link; the session it creates (no other) may set a password without the old one for 30 minutes.
- Replies on these routes never reveal whether an email has an account.

**Server-side redirect URIs MUST use `publicOrigin(request)`** from `src/lib/public-origin.ts`, NOT `new URL(req.url).origin`. Inside the container, `req.url` resolves to `http://0.0.0.0:3001/...` because Caddy terminates TLS upstream. The helper reads `X-Forwarded-Host` so OAuth providers get the real public URL. Used by `src/app/api/auth/telegram/{start,callback}/route.ts`.

## Admin + invite system

**Owner and admins.** The owner is `ADMIN_EMAIL` (`src/lib/admin.ts`), always an admin, and the only one who can make or remove others, on the Users page (`users.is_admin`, `setAdmin()`).

- Pages and actions call `requireAdmin()`, or `requireOwner()` for what only the owner may do. Elsewhere use `await isAdmin(user)`. It reads the database each time, so removing someone works at once. Never compare emails for admin rights, except to tell the owner apart.
- Admins can't change the owner's or another admin's account: with someone's email, you could sign in as them. `mayManage()` decides, and `target()` in `users/actions.ts` asks it, so every action on an account must go through one of them.
- The browser only uses `useIsAdmin()` (`GET /api/me`) to show links.
- Bible Bot's approve and deny buttons still go to `TELEGRAM_ADMIN_ID` alone.

**Users page** (`/settings/users`): list beside details, with what's open in the address (`#<id>`). The admin can change a name or email (which signs them out), send a password reset, sign someone out, unlink Telegram or delete the account. Every action checks for itself and refuses to touch the owner's email or account.

**Invite flow** (`/settings/users` admin page → `/signup/[token]` for recipients):
- Invites are rows in `invites` with token, optional bound email, expiry, and used state
- Token is `crypto.randomBytes(24).toString("base64url")` — 192-bit, single-use, generated server-side
- Bound invites lock the email field at signup; open invites accept any email
- Server action `redeemInvite` (in `src/app/signup/[token]/actions.ts`) runs a transaction: `SELECT ... FOR UPDATE` on the invite, insert into `users` with a bcrypt hash, mark invite used
- The proxy middleware allows `/signup` through without a session

## Reading plans

`src/lib/plan/plan.ts` is the whole engine: challenge schedule, splitting chapters by word count, catch-up, share links. Dates in it are whole-day numbers. The five group plans are computed from month rules, so nothing needs creating each year.

**Reader (`/read`, public).** `/read/<Book>/<chapter>#v<n>` replaced mncoleman.com/bible, which redirects here. Texts are `data/bible/<id>/<Book>.json.br`, built by `scripts/build-bible-texts.mjs` and listed in `src/lib/read/translations.ts`. Only public-domain, CC BY and CC BY-SA texts may be added; anything else goes in the Bible Gateway list in the same file. The translation is `?t=bsb` in a link, else `user_settings.reader_translation`, else a cookie. **Bible preferences** (app, version, translation) belong to the account, unless the `bible_device` cookie says this device keeps its own (`useReadingPreferences`, `/api/reading-preferences`). Read them through that hook, never from settings, and set these cookies on the server: Safari drops a page's own after 7 days. Chapters open as a full page everywhere; the pop-up reader was removed on purpose.

- `/plan` works signed out (progress in localStorage, `src/lib/plan/device.ts`) and signed in.
- A plan chosen signed out is kept (`keepPlan`). After any sign-in, `KeptPlanSync` saves it if they pressed the button for that, and otherwise only offers to, because on a shared device it may be someone else's. It never replaces a saved plan: `/plan` offers to switch. Asking for an account by email also stores it in `account_requests.plan`, and approving saves it, because that email may be opened on another device.
- **Scheduled plans** (`src/lib/plan/schedule.ts`, `/api/plan/schedule`): `reading_plans.queue` holds up to 10, soonest first. Each takes over on its start date, or as soon as the current plan is over, when the scheduler ticks or the person opens the app. Stopping a plan moves the next one up, and the synced calendar carries on through them. Choosing a later plan while one is going on asks whether to schedule it or replace the current one. Saves send `was` (`planId()` of the plan being replaced) and get a 409 if another has taken over since, so a page left open overnight can't overwrite it. Saving a plan drops anything scheduled to start before it.
- **Starting early**: a plan saved ahead of its start can be read from that day on, with every button Today has. `savePlan()` stores that day as `early` in the plan's config, and `countsFrom()` uses it, so reading from then counts. Only the server sets it: read saved plans with `storedConfig()`, and anything from a browser with `parseConfig()`, which leaves it out. Compare plans with `samePlan()`. Before the start, each day shows the first reading not finished by the day before. A scheduled plan waits until the current one is over, then can be started early too.
- `/plan/days` is the full builder, for every day of the plan; `/plan` is the short version of the same choices.
- Following a plan, nothing asks to be saved until an option is changed, and then Save shows up in that sheet. (`useAutoSavePlan`, which saves by itself with Undo, is only used by the full builder.)
- You and the Bible pages show progress in the running plan only (`progress` from `useReading()`): early reading included; empty after it ends, and without one.
- Signed in, `reading_plans` holds one small config row per user. Progress is NOT stored: it is derived from `log_entries` dated on or after the plan's start (or `early`), and marking a day writes ordinary log entries.

## Two versions

Everyone gets the simple version. **Teo's version** is a switch in Settings (`user_settings.teo_view`, read with `useTeo()`), off by default. Its home page (`src/components/teo/home.tsx`) is arranged by each person: `dashboard` holds the order, what's hidden, and whether verse counts and the last seven days (off by default) show, and the cards are listed in `src/lib/dashboard.ts`. It has the chapter boxes (tap to open, hold or swipe to mark). It leaves out explanations: pass those as `help` on `Row` and `Sheet`, and keep `note` for real information, which both versions show. When chapters open in another app, Metrics takes the Bible's place in its menu. `/settings/versions` compares the two for the admin: update `src/lib/versions.ts` with every feature added, moved or removed. Tapping a feature there shows its picture from `public/previews/` (`<number>-simple`, `-teo`, `-earlier`, or just the number when both look the same; the ones that exist are in `src/lib/previews.json`). They hold made-up people only, need a sign-in, and are kept out of the offline download in `next.config.ts`.

**"Move 12 to Teo's", "make 12 a preference"** and the like mean the numbers in that list. What each one means, and the steps, are in `docs/versions.md`. Follow it.

## Friends and groups

The tab is called Groups. `/friends`, `/groups`, `/groups/[id]`, `/invite#f.<token>` or `#g.<token>`. Teo's home page has cards for both. `/friends` redirects to `/groups`. No messaging, by design.

- `src/lib/social/store.ts` is the only code that reads one person's data for another. It returns people only through an accepted friendship or a shared group, and must never select an email. A Telegram username is only returned with `show_telegram`; the profile (`PersonDialog`) links it to `t.me`, which is how people message each other.
- Everyone shares name, plan, percent, on track or not, and the chapters read each day (`share_chapters` is no longer used); the people list on Friends shows only `findable` people, by name and username. Nothing is shared before someone sets `display_name`.
- One profile per account (name, username, what's shown), set once wherever it's first needed and edited in Settings. Joining never depends on Telegram: many people there have no username.
- `username` is unique and only for telling people apart; everything is keyed by `users.id`, so it can change. Never fill it from an email or Telegram username.
- Any account can join the challenge group. A friend request needs the other person to be `findable` or in a group with you.
- `src/lib/plan/status.ts` compares words read against words due (days hold very different numbers of chapters), in the reader's own `timezone`.
- Friend links are hashed, single use, 14 days. Group links are stored readable so the owner can copy them again; removing someone replaces the link. A declined request stays, looks unanswered to the sender, and can't be repeated.
- The `group_members_gone` trigger deletes empty groups and passes an ownerless one to its longest member.
- `/api/social` is `no-store` and `NetworkOnly` in `sw.ts`. Keep it that way. Only `/api/social/photo/[id]` (Telegram pictures, shown by `Avatar`) may be kept by the browser, and it has to ask again each time (`no-cache`). `photoChatId()` decides who may see one: whoever can see the name.
- **Feedback** (Settings, `/api/feedback`) is private: saved in `feedback`, sent to the admin on Telegram, and listed at `/settings/feedback`, where the admin can reply or delete. Everyone else sees only their own there. A first reply shows once as a message and as a row on You, and sends an email without its text. Suggestions from the Resources page land there too, as kind `resource`, and may come from people without an account (`sender_name`). This repo is public, so never put feedback in it or in its issues.
- **Live notifications** (`src/lib/live.ts`): `tell()` also wakes any open copy of the app through Postgres `NOTIFY`, because two copies of the server run. `/api/social/live` only says "look again"; the data still comes from `/api/social`.
- **Kinds of notification** (`src/lib/notify-prefs.ts`): each can be on or off for the app (messages while it's open, and devices) and for Telegram. `user_settings.notify_prefs` holds only what someone changed, so read it through `wants()`. Every `tell()` names its kind; a new kind goes in `NOTIFY_KINDS` and shows up in Settings by itself.
- **Daily reading** (`src/lib/reminders.ts`): sent to devices, Telegram or both by the workflow scheduler at `reminder_time` in the reader's time zone, once a day, and skipped when the reading is done.
- **Telegram notifications** (`telegram_notify`, `src/lib/telegram-user.ts`): `tell()` sends what the app shows. Bots can't write first, so turning them on needs Start pressed in Bible Bot; the webhook then gets `/start notifications`. The answer has a Continue button that opens Today as the Mini App, because a plain link would open a browser where they may not be signed in. The webhook must be registered with `allowed_updates: ["callback_query","message"]`.
- **In the group's plan** (`inGroupPlan`) means the whole Bible within the group's dates. Order, reading days and an early finish are each person's choice. They're behind only if they're behind both their own schedule and the group's (`standingOf`), and reading counts from the group's start (`countsFrom`).
- `telegram_identities.telegram_id` is the sign-in id, different for every app. Bots only know `chat_user_id`; use that to ask about the group chat.
- **Notifications on a device** (`src/lib/push.ts`, `/api/push`, `use-push.ts`): `tell()` sends to Telegram and to every device in `push_subscriptions`. The keys are made once and kept in `push_keys`; replacing them turns every device off. iPhones only allow this from the Home Screen app. Signing out removes the device, and only addresses of the known push services are accepted.
- **Synced calendar** (`/api/calendar/<token>.ics`): public by its private address in `calendar_feeds`, and holds only the reading plan.
- What's new (`getNotices`: the dot on Groups, and messages while the app is open) is worked out from friendships and memberships; only `notifications_seen_at` is stored.
- **Chapter buttons** (`ChapterButton`) open on a tap and toggle on a swipe, on Teo's home page and the signed-out plan page. With `holds` (Teo's only) holding one toggles it too. `SelectChapters` marks many at once: nothing is saved until Done, and clearing goes through `unmarkChapters`, which keeps the rest of a longer entry. Unmarking one chapter of a longer entry saves the rest first, then deletes the original. iPhones have no vibration for web pages, so `src/lib/drag-haptic.ts` lays one invisible Safari switch over all of them; read its notes before changing touch handling, and test on a real iPhone, because simulators don't show the problems.
- On a plan, a day's goal is the verses in that day's reading (`useDayGoals`). `daily_verse_count_goal` is the average, used without a plan and on Metrics.
- Teo's home page cards and their order live in `user_settings.dashboard`; the list is `src/lib/dashboard.ts`.

## Navigation

`TABS` in `src/components/simple/shell.tsx` is the signed-in menu: Today, Bible, Groups, You. It highlights a tab as soon as it is tapped and fetches the four pages ahead, so they must not carry data in their server render: load it with a hook. Signed-out pages in `FRONT` (`src/lib/public-pages.ts`) stand alone with a way back; the others get a small header.

The profile picture opens Settings (`account-link.tsx`): in the top right corner on phones, except on a chapter, and at the bottom of the sidebar on computers, under Feedback.

**On phones the page scrolls inside `Scroller`** (`components/simple/scroller.tsx`), not the document, because iOS 26 shows a scrolling document through under the bottom bar. There, `window.scrollY` is always 0 and `window.scrollTo` does nothing: use `scrollToTop()`. Computers, `/start` and signed-out pages scroll the document.

## Workflows

`src/instrumentation.ts` starts a 30-second scheduler in the app process (`src/lib/workflows/`), managed at `/settings/workflows`: the monthly challenge poll and the Advent readings. Chat ids and readings live in the `workflows` table because this repo is public. The unique `(workflow_key, slot)` in `workflow_runs` is what prevents a double post. A post is only retried (for 10 minutes) when it certainly never went out (`NotSent`: the harmless `getMe` before it failed, or the connection was never made). Any other failure is final and reported to the owner through Bible Bot and on their devices.

## Data API

Client hooks call the app's own routes via `src/lib/api.ts` (thin fetch wrapper, throws on non-2xx):

- `GET|POST /api/log-entries`, `PATCH|DELETE /api/log-entries/[id]`, `POST /api/log-entries/bulk`
- `GET|POST /api/social` (POST takes an `action`), `GET /api/social/groups/[id]`
- `GET|PUT /api/settings` (PUT is a single upsert, column-whitelisted)
- `GET /api/telegram-identity`, `POST /api/auth/telegram/unlink`
- `GET|PUT|DELETE /api/plan`
- `GET|POST /api/auth/password`
- `GET /api/me` → `{ id, email, name, hasTelegram, isAdmin }`; `GET /api/me/photo` → their own Telegram picture through Bible Bot (`src/lib/telegram-photo.ts`), or 204

`src/lib/db.ts` registers a pg type parser that returns DATE columns as `"YYYY-MM-DD"` strings — the app compares dates with plain string ordering; don't remove it.

## Project Structure

```
src/
├── app/                          # Next.js App Router pages
│   ├── today/                    # Daily reading log + suggestions + plan status
│   ├── books/                    # Book list + [bookIndex] detail
│   ├── checklist/                # Redirects to /books
│   ├── calendar/                 # Redirects to /metrics
│   ├── metrics/                  # You: ring, streak, month; charts/ has completion, pace and graphs (/progress redirects here)
│   ├── settings/                 # Version, bible prefs, notifications, account, import/export, admin pages
│   │   └── users/                # Admin-only user management + invite UI
│   ├── signup/[token]/           # Invite redemption flow
│   ├── login/                    # Email/password + Telegram sign-in
│   ├── api/                      # Auth + data route handlers (see Data API)
│   └── sw.ts                     # Serwist service worker source
├── proxy.ts                       # Session-verify proxy (jose only, no DB)
├── components/ui/                 # shadcn/ui primitives — DO NOT edit
├── hooks/                         # React Query hooks
└── lib/
    ├── bible/                     # Verse encoding, books, chapter counts, app URLs
    ├── auth/                      # session/server/password/users
    ├── db.ts                      # pg Pool (server-only)
    ├── api.ts                     # client fetch wrapper for /api routes
    ├── types.ts                   # LogEntry / UserSettings / TelegramIdentity
    ├── admin.ts                   # requireAdmin() + ADMIN_EMAIL constant
    └── public-origin.ts           # X-Forwarded-Host-aware origin helper

db/schema.sql                       # Canonical Postgres schema
db/migrate-from-supabase.sh         # Historical one-time Supabase → bible-db migration
.github/workflows/deploy.yml        # CI/CD: rsync + build + restart + healthcheck
Dockerfile                          # Multi-stage: deps → builder → app
docker-compose.yml                  # app (127.0.0.1:3001) + db (bible-db)
```

## Bible Data Layer (`src/lib/bible/`)

This is the heart of the app. All verse math happens here.

- **`bible.ts`** — `Bible` namespace with verse ID encoding, range parsing, segment generation, display formatting. Verse IDs use encoding: `100000000 + book*1000000 + chapter*1000 + verse`.
- **`bible-books.ts`** — 66 books with name, abbreviations, chapter count, testament info. English only.
- **`chapter-verses.ts`** — 1189 chapter→verse count mappings (KJV numbering). Keyed by verse ID with chapter=index, verse=0.
- **`bible-apps.ts`** — URL generators for Bible Gateway, YouVersion, Blue Letter Bible, etc.
- **`recommendations.ts`** — Reading suggestions.
- **`date-helpers.ts`** — Date utilities using date-fns.

Key functions: `Bible.parseVerseRange()` converts display strings like "Genesis 1:1-5" to verse ID ranges. `Bible.displayVerseRange()` does the reverse. `Bible.generateBibleSegments()` produces read/unread segments for the whole Bible.

## Performance

`next.config.ts` opts into `experimental.optimizePackageImports` for `lucide-react`, `date-fns`, `radix-ui`, `@tanstack/react-query`, `recharts` — these have barrel files that webpack can't tree-shake without help.

Caddy serves `_next/static/*` with `Cache-Control: public, max-age=31536000, immutable` and compresses everything with zstd (preferred) or gzip. HTTP/3 is enabled via `alt-svc` header — browsers upgrade on second visit. Don't add a manual `@static` matcher to the Caddyfile that includes `/sw.js` — Serwist's SW needs `max-age=0` to be updatable, which Next.js sets correctly on its own.

## Conventions

- **Tailwind v4 syntax:** `@import "tailwindcss"` + `@theme inline` + `@custom-variant dark` in globals.css. No tailwind.config.
- **shadcn/ui:** New York style. Add components with `npx shadcn add <component>`. Avoid editing `src/components/ui/`, because re-adding a component with `npx shadcn add` replaces local changes. `progress.tsx` and `sonner.tsx` already carry theme edits; re-apply them if you re-add either.
- **Tracker pages are `"use client"`** — React Query requires client components. (Exception: `/settings/users` and `/signup/[token]` are server components that render client children, since they need server-side admin gates / token validation.)
- **Verse ranges are always within a single book** — `validateRange()` enforces this.
- **Total verse count:** 66 books, 1189 chapters, 31,102 verses (KJV numbering).
- **Pickers:** with a mouse, use the app's own (`DateInput`, `Pick`, `ColorPicker`); by touch the same components show the device's. Never use a bare `type="date"`, `<select>`, `type="color"` or `confirm()` (use `ConfirmButton`).

## Style Guidelines

- Labels name the thing or the action ("Customize order"), never the user talking about themselves ("How I read it", "My plan"). Sentences to the reader say "you". The app speaks as the platform, never as one person: no "I", "we" or Matthew's name.
- Glass cards (`Surface`) on the fixed gradient (`BeamsBackground`), rounded rectangles instead of pills. Icons are outlines from `components/simple/icons.tsx`, each yellow, blue or green and nothing else; `IconMotion` plays their small movement.
- `text-muted-foreground` for secondary text, `text-primary` for emphasis.
- Progress indicators: `<Progress>` for percentages, `<SegmentBar>` for read/unread.
- Toast via `sonner` for success/error feedback.
- 3D layered box shadows on cards and tabs (stacked 1→2→4→8→16px). Never use `transform: scale()` on elements inside flex/grid — causes layout shifts.
- Icons from `lucide-react` only. Default size `w-4 h-4` or `w-3.5 h-3.5`.
- Mobile font size bumped to 18px root.

## Things that bit us once and shouldn't again

- **A page left open overnight kept writing to yesterday.** Use `useTodayString()`, never `new Date()` once at render.
- **`differenceInDays` cuts off partial days.** Use calendar days, and count both the first and the last day of a plan.
- **One tap in the checklist deleted the same chapter from every other day.** Unticking only removes today's own entry for exactly that chapter.
- **Undoing a failed save put back an old copy of the whole list.** Undo only the one change.
- **Anything read from `localStorage` during render** needs `useSyncExternalStore` with a server value, or the page mismatches on load.

- **`url.origin` inside the Docker container resolves to `http://0.0.0.0:3001/...`** — Caddy terminates TLS upstream, so `req.url` is the Node listen address, not the public URL. Use `publicOrigin(request)` from `src/lib/public-origin.ts` for any redirect that leaves our server. Bit us on Telegram OAuth (`redirect_uri required` error from oauth.telegram.org).
- **`/api/` GET reads must be NetworkFirst in the service worker, never StaleWhileRevalidate** — SWR returns stale cached data instantly after mutations, making optimistic updates revert.
- **`@serwist/next` is webpack-only.** Next 16 defaults `next build` to Turbopack which silently produces no `public/sw.js`. `npm run build` is pinned to `next build --webpack`. Dev is fine on Turbopack (Serwist disabled there).
- **Proxy middleware redirects `/sw.js` to `/login`** if you don't explicitly bypass it. The matcher in `src/proxy.ts` excludes `/sw.js`, `/sw.js.map`, `/swe-worker-*.js`. Don't narrow it.
- **Keep `pg` (and anything touching `src/lib/db.ts`) out of `src/proxy.ts`.** Next 16 runs the proxy on the Node.js runtime, so it would load, but the proxy runs on every matched request and the session check is a stateless JWT verify by design.
- **Old migration 005's CHECK constraints were never applied in prod** and live data violates them (`beam_noise_intensity` 1.25 > 1). `db/schema.sql` intentionally omits them — don't "restore" them without cleaning the data first.
- **The old GoTrue bcrypt hashes are `$2a$10$`** — bcryptjs verifies them natively. If auth is ever swapped again, hashes must carry over the same way.
