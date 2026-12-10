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

## Deploy (Cloudflare Pages)

Connect the GitHub repo in the Cloudflare dashboard (Workers & Pages → Create → Pages → Connect to Git), then:

| Setting | Value |
|---|---|
| Production branch | the branch to deploy (e.g. `main`) |
| Build command | `pip install -r pipeline/requirements.txt && cd app && npm ci && npm run build` |
| Build output directory | `app/dist` |
| Root directory | *(leave empty: the repo root)* |

Every push to that branch deploys. Installed apps pick up the new version and show "A new version is ready" under **More**.

## Layout

| Path | What |
|---|---|
| `src/content/` | Types for the pipeline's JSON, loading and indexing |
| `src/db/` | Dexie schema, settings, backup export/import |
| `src/srs/` | ts-fsrs wrapper: grading, learned concepts, mastery |
| `src/feed/queue.ts` | The queue builder (pure functions, unit-tested) |
| `src/ui/cards/` | The six card types |
| `src/ui/screens/` | Feed, Focus mode, Map, More, onboarding, sheets |
| `src/styles/global.css` | Dark theme tokens and all styles |
