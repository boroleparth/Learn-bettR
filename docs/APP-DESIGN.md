# Learn-bettR — App Design (PWA)

> How the app itself is built and behaves. The product design (syllabus, content model, feed rules, accounts) is in [`DESIGN.md`](DESIGN.md); this document turns it into screens, gestures, data and code.
>
> Status: **v0.2 (2026-12-10)**. Step 2a (feed prototype) is built in [`app/`](../app/README.md); not yet deployed.

---

## 1. Decisions (owner, 2026-12-10)

| Question | Decision |
|---|---|
| UI framework | **React + TypeScript**, built with **Vite** (a job-relevant stack, so the app doubles as a portfolio project) |
| Backend for login and sync | **Supabase** (PostgreSQL + row-level security), added in step 2b |
| Look | **Dark only**, reels-style |
| Build order | **Prototype first**: the full feed with no backend, on the phone; accounts and sync next |

---

## 2. Build steps

| Step | Scope | Done when |
|---|---|---|
| **2a. Feed prototype** | PWA shell, all 6 card types, lessons, recall + FSRS, swipe back, Focus mode, bookmarks, flags, settings, export/import, offline install | The owner uses it daily on the iPhone from the Home Screen, with no network |
| **2b. Accounts + sync** | Supabase invite-only login, background sync of progress, restore on a new device | A second device shows the same progress |
| **3. Map + search** | Tree browser with mastery colours, search, history list | Any concept is reachable in 2 taps or a search |
| **4. Tabs** | Interview and Aptitude tabs (once their packs exist), domain mix | — |
| **5. Polish** | Reminders (Web Push), flag-to-review loop, animations | — |

Until packs are reviewed, the prototype **includes draft packs** and shows a small "draft" tag on them, so the owner can review content while using the app. A build flag switches to `live`-only later.

---

## 3. Screens

```
┌──────────────────────────┐
│ AI › Agents › MCP    ⋯   │  breadcrumb (tap → Focus mode)
│ ▮▮▮▯▯▯  Lesson 3/6       │  lesson progress (Learn phase only)
│                          │
│   Card content           │                         ┌─┐
│   (explainer, steps,     │      side actions →     │☆│ bookmark
│    compare, flashcard,   │                         │⚑│ flag
│    mcq, true/false)      │                         │↗│ focus / re-learn
│                          │                         └─┘
│                          │
├──────────────────────────┤
│  Feed     Map     More   │  bottom tab bar
└──────────────────────────┘
```

| Screen | 2a contents |
|---|---|
| **Feed** | Full-screen vertical card feed (§4) |
| **Map** | Simple list: domains → topics → concepts, with a mastery count per topic (`7/11 known`) and a "draft" tag. Tap a concept → Focus mode. The full tree browser and search come in step 3 |
| **Focus mode** | One concept's whole pack in order, no interleaving; opened from a breadcrumb or the Map. A back arrow returns to the exact feed position |
| **Bookmarks** | List of bookmarked cards (under More) |
| **More / Settings** | New concepts per day, domain on/off, export/import progress (JSON file), flagged cards list, install help, reset progress, app + content version |
| **Onboarding** | First open: what the app is, a 3-step "Add to Home Screen" guide on iOS, and a choice of how many new concepts a day |

Interview and Aptitude tabs stay hidden until those domains have packs.

---

## 4. The feed: gestures and card behaviour

### 4.1 Gestures (taps and swipes only, never typing)

| Gesture | Action |
|---|---|
| Swipe up | Next card |
| Swipe down | Previous card (the whole session's history, like reels) |
| Tap inside a Steps card | Next step (a "back" chip returns one step) |
| Tap a flashcard / compare in Recall | Reveal the answer |
| Tap an option / True / False | Answer (graded instantly) |
| Tap breadcrumb | Focus mode for that concept |
| Long-press a card | Quick menu: bookmark, flag, copy card ID |

Swiping is implemented with **CSS scroll-snap** (`scroll-snap-type: y mandatory`, one card = one viewport), which feels native on iOS and costs no JavaScript per frame. Only a window of about 7 cards around the current one is rendered.

### 4.2 Learn phase

- A new concept plays as **one uninterrupted lesson** (hook → summary). A progress bar shows `Lesson 3/6`.
- Explainers render Markdown (bold, bullets, numbered lists, inline code for names).
- Steps cards show one step at a time, with the `state` line as a highlighted status chip that changes at each tap; the `takeaway` appears after the last step.
- Compare cards show the table fully open.
- After the summary card the concept counts as **learned**, and its recall cards enter the FSRS queue (first one due a short time later in the same session, see §5).

### 4.3 Recall phase

| Card | Before answer | After answer |
|---|---|---|
| Flashcard | Front only; tap to reveal | Back + **Didn't know** / **Knew it**; "Explain more" shows `deeper` |
| MCQ | Question + options | Correct option green, a wrong pick red, `explain` shown |
| True/False | Statement + two buttons | Same as MCQ |
| Compare | Front + empty table; tap to reveal | Table + self-grade buttons |

- Swiping past an unanswered recall card **skips** it: not graded, put back in the queue.
- After a miss, a **"Re-learn this"** button opens the linked learn card (`teach:`) in place; swiping on resumes the feed.
- Feedback is visual (colour + short animation). Haptics on Android only (iOS Safari has no vibration API).

### 4.4 Visual style (dark only)

- Background near-black (`#0b0b0f`), cards a raised dark grey, text off-white, minimum 17 px body text.
- **One accent colour per domain** (used for the breadcrumb, progress bar and step chips), so interleaved cards are easy to tell apart at a glance.
- Green / red reserved for right / wrong.
- Respect iPhone safe areas (notch, home indicator) with `env(safe-area-inset-*)`; full height via `100dvh`.
- System font stack (SF Pro on iPhone); no web-font download.
- The card designs in the earlier design canvas artifact are the starting point, adapted to dark.

---

## 5. What the feed shows next

The queue builder runs whenever the user is within ~5 cards of the end of the queue. It follows `DESIGN.md` §5.2:

1. **Due reviews first.** Recall cards whose FSRS due date has passed, ordered by how overdue they are, and **interleaved** so two cards from the same concept are never next to each other (and the same domain rarely twice in a row).
2. **A new lesson every ~6 reviews**, while today's new-concept limit (default **15**, a setting) isn't used up. The next concept is chosen by domain rotation, then within that domain: stage → soft prerequisites already learned → tier (core first) → curriculum order. Only same-domain prerequisites count, because interleaving means another domain's order can't be controlled.
3. **Fallbacks** when nothing is due and the daily limit is reached: early reviews of the weakest cards (lowest FSRS retrievability), then more new concepts beyond the limit, then "nothing due" with a "keep going anyway?" choice. The feed never hard-stops.

**Same-session reinforcement:** FSRS's short "learning" steps bring a just-learned or missed card back within the session (around 10 minutes later), mixed between other cards.

---

## 6. Spaced repetition (FSRS)

- Library: **`ts-fsrs`** (the reference TypeScript implementation).
- Grades: wrong / Didn't know → `Again`; correct / Knew it → `Good`. No Hard/Easy buttons (taps stay simple).
- Target retention: 0.9 (default), editable later.
- Only **recall cards** are scheduled. Learn cards are not; a concept's mastery is derived from its recall cards:
  - **new**: not yet learned;
  - **learning**: learned, some recall cards below stability ~7 days;
  - **known**: every recall card at stability ≥ 21 days.
- **Content updates:** card state is keyed by card ID. If a card's text changes, its state is kept; if a card is retired (`retired:` in the pack), its state is archived and it leaves the queue.

---

## 7. Data

### 7.1 Content (static, same for everyone)

The pipeline's `build` output becomes the app's content:

| File | Contents | Size now |
|---|---|---|
| `syllabus.json` | Domains, tree, tiers, tools, indexes | ~0.2 MB |
| `cards/<domain>.json` | All packs of one domain | ~1 MB total for 211 packs |

At ~540 packs the total is roughly 3 MB, so **all content is cached on the device**: the service worker precaches it, and every card works offline. Each build writes a content version (hash); when it changes, the app downloads the new files in the background and switches on the next open.

### 7.2 User state (on the device, IndexedDB via Dexie)

| Table | Key | Fields |
|---|---|---|
| `cardState` | cardId | FSRS fields (due, stability, difficulty, reps, lapses, state, last review), updatedAt |
| `reviewLog` | id (uuid) | cardId, grade, reviewedAt, elapsed time, FSRS snapshot |
| `conceptState` | conceptId | learnedAt, lessonPosition, updatedAt |
| `bookmarks` | cardId | createdAt |
| `history` | id | cardId, seenAt (last ~500) |
| `flags` | id (uuid) | cardId, reason (wrong / unclear / typo / other), createdAt |
| `settings` | key | value |

Every row carries `updatedAt`, and append-only rows use UUIDs, so step 2b can sync them without a schema change. On first open the app calls `navigator.storage.persist()` to reduce the chance of iOS clearing storage, and Settings offers **export/import** of all user state as one JSON file.

### 7.3 Sync (step 2b)

- Supabase **Auth**, **email + password** (owner's choice, 2026-12-10: Supabase's built-in mailer only reaches the project's own team, so email links or codes would need a separate email service). Sign-up is disabled; the owner creates up to 4 users in the dashboard. Signing in is optional: the app works device-only without it.
- One Postgres table, `user_rows (user_id, tbl, key, data jsonb, updated_at, server_at)`, with **row-level security** (`user_id = auth.uid()`). Schema: `app/supabase/schema.sql`.
- **Local-first**: the app reads and writes IndexedDB only; sync pushes rows changed since the last push and pulls rows the server stamped since the last pull. Conflicts: latest `updatedAt` wins per row (a trigger ignores older writes); review logs are append-only, so they never conflict. `history` is not synced.
- When a different user signs in on a device, its local progress is cleared first. Reset and backup import replace the synced progress too.
- Flags from every user can be read by the owner with `select * from public.all_flags` in the SQL Editor.

---

## 8. Architecture

```
app/
  index.html
  public/            icons, apple-touch-icon, manifest bits
  src/
    content/         load syllabus + cards, types matching the pack schema
    srs/             ts-fsrs wrapper, grading, mastery
    feed/            queue builder (pure functions, unit-tested)
    db/              Dexie schema, export/import
    ui/
      cards/         Explainer, Steps, Compare, Flashcard, Mcq, TrueFalse
      feed/          FeedView (scroll-snap), SideActions, Breadcrumb
      screens/       Map, Focus, Bookmarks, Settings, Onboarding
    styles/          tokens.css (colours, spacing), global.css
  vite.config.ts     React + vite-plugin-pwa (Workbox)
```

| Concern | Choice |
|---|---|
| Build | Vite, React 19, TypeScript (strict) |
| PWA | `vite-plugin-pwa`: manifest, service worker, precache of app + content |
| Storage | Dexie (IndexedDB) + `dexie-react-hooks` for live queries |
| Scheduling | `ts-fsrs` |
| Markdown | A small renderer limited to bold, lists and inline code (`marked` + a sanitiser, or a hand-rolled subset) |
| State | React state + Dexie live queries; no extra state library unless needed |
| Styling | Plain CSS with variables (CSS modules); no UI kit |
| Routing | A small tab + overlay state; no router library at first |
| Tests | **Vitest** for the queue builder, grading and import/export; **Playwright** with iPhone emulation for a smoke test of the feed |

The content pipeline stays in Python. A script copies `build/` into the app's `public/content/` before each app build, so the app never parses YAML.

---

## 9. iPhone specifics

- Installed from Safari via Share → **Add to Home Screen**; `display: standalone`, dark `theme-color`, `apple-mobile-web-app-status-bar-style: black-translucent`.
- `overscroll-behavior: none` and `touch-action: manipulation` to stop rubber-banding and double-tap zoom.
- No reliance on the vibration API; Web Push (step 5) works only once installed (iOS 16.4+).
- Storage: `persist()` + export file + (step 2b) cloud copy, so nothing is lost if iOS evicts data.

---

## 10. Hosting

A static site on a free host, rebuilt on every push to the main branch.

- **Chosen (2026-12-10): GitHub Pages**, since the repo is public: https://boroleparth.github.io/Learn-bettR/, deployed by `.github/workflows/pages.yml` from `main`. The app is built with `BASE_PATH=/Learn-bettR/`.
- Cloudflare Pages or Vercel would also work (Cloudflare also supports private repos).

The owner connects the host to the repo once; after that, every merge deploys automatically and the installed app updates itself.

---

## 11. Open questions

1. **Sign-in method** for step 2b: magic link, email + password, or Google.
2. **Hosting**: Cloudflare Pages (recommended) or another host; is the repo private?
3. **App name and icon**: keep "Learn-bettR"?
4. **Daily new-concept default**: 15 proposed.
5. **Draft packs** in the prototype: show with a "draft" tag (proposed) or only reviewed ones?
