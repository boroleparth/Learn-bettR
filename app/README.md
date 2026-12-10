# Learn-bettR app (PWA)

The installable feed app. Design: [`docs/APP-DESIGN.md`](../docs/APP-DESIGN.md). This is **step 2a**, the feed prototype with no backend: all progress lives on the device (IndexedDB), with export/import in **More**.

## Run it

```bash
pip install -r ../pipeline/requirements.txt   # once: the content build needs PyYAML
npm install
npm run dev        # builds content (drafts included) and serves at http://localhost:5173
npm test           # Vitest: queue builder, scheduler, text renderer, real-content checks
npm run build      # production build into dist/ (service worker + precached content)
npm run preview    # serve dist/ to try the installable, offline version
```

`npm run content` runs `python3 -m pipeline build --include-drafts` in the repo root and copies `build/` into `public/content/` with a `manifest.json` (content version hash).

- `CONTENT_LIVE_ONLY=1 npm run build` ships only `live` packs.
- `SKIP_PIPELINE=1` copies the existing `build/` without rebuilding.

## Deploy (GitHub Pages)

Live at **https://boroleparth.github.io/Learn-bettR/**. `.github/workflows/pages.yml` builds and deploys on every push to `main` (or by hand from the Actions tab). It sets `BASE_PATH=/Learn-bettR/` (the app's sub-path) and the public Supabase URL and publishable key. One-time setup: repo **Settings → Pages → Source: GitHub Actions**. Pages is free because the repo is public.

Installed apps update by themselves: the new version loads the next time the app is opened or reloaded (and it checks every 30 minutes). Run `BASE_PATH=/Learn-bettR/ npm run build && npm run preview` to try the sub-path locally.

## Login and sync (step 2b, Supabase)

Sign-in is optional: without it the app keeps working on the device alone. With it, progress syncs between devices. Invite only, email + password.

One-time setup by the owner:

1. Create a free project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: paste [`supabase/schema.sql`](supabase/schema.sql) and run it.
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". Keep Email on.
4. **Authentication → Users → Add user → Create new user** for each person (up to 4): email, a password, and tick **Auto Confirm User**. Send them the password yourself.
5. **Project Settings → API Keys**: copy the **publishable** key (`sb_publishable_…`; the legacy anon key also works), and the **Project URL** (`https://<ref>.supabase.co`, under Project Settings → Data API). Set them as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.github/workflows/pages.yml` (already done for project `tegslbpusexvalhwqchn`). For local runs put them in `app/.env.local` (git-ignored). The publishable key is safe in the browser: row-level security limits each user to their own rows. Never use the secret (`sb_secret_…`) or service_role key in the app.

How it works: one table `user_rows` holds every synced row (`tbl`, `key`, `data`, `updated_at`), with row-level security on `auth.uid()`. The app pushes rows changed since the last push and pulls rows the server stamped since the last pull, a few seconds after each change, every 2 minutes, and when the app is hidden. Latest `updatedAt` wins, and a server trigger ignores older writes. Review logs are append-only. The `history` table stays on the device. Everyone's flags: `select * from public.all_flags;` in the SQL Editor.

## Layout

| Path | What |
|---|---|
| `src/content/` | Types for the pipeline's JSON, loading and indexing |
| `src/db/` | Dexie schema, settings, backup export/import |
| `src/sync/` | Supabase client, push/pull sync, merge rules (step 2b) |
| `supabase/schema.sql` | The server table, row-level security and the flags view |
| `src/srs/` | ts-fsrs wrapper: grading, learned concepts, mastery |
| `src/feed/queue.ts` | The queue builder (pure functions, unit-tested) |
| `src/ui/cards/` | The six card types |
| `src/ui/screens/` | Feed, Focus mode, Map, More, onboarding, sheets |
| `src/styles/global.css` | Dark theme tokens and all styles |
