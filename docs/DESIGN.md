# Learn-bettR — Design Document

> Status: **v0 draft, design phase.** No app code yet. This doc is the single source of truth for what we are building; change it before changing the plan.
> Last updated: 2026-12-09

---

## 1. Vision

Replace mindless scrolling with scrolling that teaches.

Learn-bettR is a **reels-style vertical feed of small learning cards** covering the CS fundamentals, engineering concepts and industry tools that matter for getting a software job. It is used the way Instagram is used (about 1.5 hours a day, in short and long bursts) but every swipe moves knowledge into long-term memory.

### Principles

1. **Scrolling is the interface.** Endless, vertical, one idea per screen. It is fine (good, even) for it to feel like scrolling.
2. **Taps only.** The user never types an answer. Interaction is: read, tap to reveal, tap a choice, swipe.
3. **Concepts, not code.** No cards that require reading or tracing code. Cards clear up *ideas*: what, why, how, trade-offs, real-world use.
4. **Grounded in real jobs.** Every concept connects to tools used in industry worldwide (PostgreSQL, Redis, Docker, Nginx, React, AWS, Git, ...), so it makes sense from an interviewer's point of view.
5. **Organised like a library, not a game.** Everything sits in one systematic tree with a clear learning flow. Prerequisites are **suggestions, never locks**: any card is reachable at any time.
6. **Market-graded.** Concepts carry an importance tier so time goes to what the job market actually values.
7. **Works without the internet and without AI.** The app is self-contained. AI is used only while *writing* content.
8. **A few private users.** Built for the owner plus up to 3 invited people (max 4 accounts). Each has their own private progress. No social features.

### Non-goals (for now)

- No chatbot, no typed answers, no free-text input (search is the only place text is typed).
- No code-reading or code-writing exercises.
- No heavy gamification (no XP, leaderboards, levels). Minimal progress visuals only.
- No native App Store app.

---

## 2. Platform: Progressive Web App (PWA)

**Decision:** Build a PWA, installed via "Add to Home Screen".

| Need | How the PWA covers it |
|---|---|
| Runs on iPhone without paying for the App Store | Hosted as a static site, installed from Safari |
| Also works on Android | Same app, same link; Chrome offers a native-feeling install |
| Feels like an app | Full-screen standalone mode, no browser chrome |
| Works offline | Service worker caches the app and all card content |
| Keeps progress | Stored on-device (IndexedDB) |
| Reminders | Web Push (iOS 16.4+ for installed PWAs, all modern Android) |
| Free hosting and instant updates | GitHub Pages / Cloudflare Pages / Vercel; a push to the repo updates the app |

**Design target:** iPhone Safari first (the strictest environment), Android verified second, desktop browser as a bonus.

### Risks and mitigations

- **iOS may evict web storage** under storage pressure → request persistent storage (`navigator.storage.persist()`), plus **export/import progress** as a file, plus (later, optional) a tiny sync backend.
- **No vibration API on iOS Safari** → feedback is visual only; haptics are an Android-only bonus.
- **Push on iOS requires the app to be installed to the Home Screen** → onboarding screen explains the install.

### Tech stack (open, recommendation)

Not decided yet. Recommendation for discussion:
- **UI:** a light framework that does smooth touch/scroll well (e.g. Svelte or Preact) + CSS scroll-snap for the feed.
- **Storage:** IndexedDB via a small wrapper.
- **Scheduling:** an FSRS implementation (e.g. `ts-fsrs`).
- **Search:** an in-browser full-text index (e.g. MiniSearch or FlexSearch).
- **Build:** Vite + a PWA plugin, deployed to a free static host.

---

## 3. Information architecture: the syllabus tree

All content hangs off **one tree**. The tree is the backbone of navigation, search, ordering and progress.

```
Domain        os
└─ Topic      os.sync
   └─ (Subtopic, optional)
      └─ Concept   os.sync.semaphore        ← the unit you "learn"
         └─ Cards  os.sync.semaphore#01..#08
```

- A **concept** is the smallest learnable unit and owns a *pack* of cards (see §4).
- Subtopics are optional and only used where a topic is too big to scan.
- The tree is stored as data in [`/syllabus`](../syllabus/README.md), one file per domain.

### 3.1 IDs: every node has an address

Every node has a **permanent, human-readable, hierarchical ID** that is also its path:

```
dbms                               domain
dbms.indexing                      topic
dbms.indexing.b-tree-index         concept
dbms.indexing.b-tree-index#04      card
```

Rules:
- Lowercase, kebab-case segments, joined by `.`; cards append `#NN`.
- A node's ID always starts with its parent's ID (**materialised path**). This makes branch queries trivial: "everything in OS sync" = all IDs with prefix `os.sync.`.
- IDs are **stable**: once content exists, an ID is never reused for something else. Renaming a title does not change the ID; moving a node gets a redirect entry (`moved_from`).

### 3.2 Making the tree fast to search (the "hash")

Three indexes, all built once when content loads, all offline:

1. **ID map** — a hash map `id → node`. O(1) jump to any domain, topic, concept or card (used by breadcrumbs, links, history, bookmarks).
2. **Prefix/branch lookup** — because IDs are paths, a sorted ID list answers "all descendants of X" with a range scan.
3. **Full-text index** — titles, **aliases** (e.g. `semaphore` ↔ "counting lock"), tags, tools and card text. Typing "lock" finds mutex, semaphore, database locks and Redis distributed locks.

### 3.3 Cross-cutting tags (facets)

Besides its single home in the tree, each concept carries facets that cut across domains:

| Facet | Example values | Used for |
|---|---|---|
| `tier` | `core`, `important`, `good` | market grading, feed priority |
| `tools` | `postgresql`, `redis`, `docker`, `react`, `aws` | "show me everything about PostgreSQL" |
| `roles` | `backend`, `frontend`, `general` | filtering (backend and frontend are weighted equally by default) |
| `aliases` | alternate names and abbreviations | search |

Tools come from a controlled registry ([`syllabus/tools.yaml`](../syllabus/tools.yaml)) so the same tool is always spelled the same way.

### 3.4 Market tiers

| Tier | Meaning |
|---|---|
| **core** | Expected of every fresher software engineer; comes up in most interviews and day-one work |
| **important** | Common in interviews and jobs; strengthens a profile noticeably |
| **good** | Useful depth or breadth; learn once the core is solid |

Tiers are an editorial judgement and will be revisited.

### 3.5 Learning flow and soft prerequisites

- Inside each domain, topics and concepts are listed **in learning order**. Reading the tree top-to-bottom is a sensible course.
- Concepts may list `prereqs` (any IDs, including in other domains — e.g. `dbms.transactions.*` builds on `os.sync.*`).
- Prerequisites are **never locks**. Opening a concept early shows a gentle banner: *"Recommended first: Mutex (30% learned)"* with a tap to go there.
- The feed *prefers* introducing concepts whose prerequisites are reasonably learned (see §5), but the user can always override.
- Across domains, every topic belongs to a **stage** (1 Foundations → 2 Core CS → 3 Applied engineering → 4 Systems & beyond). Stages give the interleaved feed a global curriculum; a concept's prerequisites are always in its own stage or earlier. Full tree rules: [`syllabus/README.md`](../syllabus/README.md) §1.

### 3.6 Domains

| Domain | ID | Where it appears |
|---|---|---|
| CS Fundamentals | `cs` | Main feed |
| Object-Oriented Programming | `oop` | Main feed |
| Data Structures & Algorithms (conceptual) | `dsa` | Main feed |
| Operating Systems | `os` | Main feed |
| Databases | `dbms` | Main feed |
| Computer Networks | `net` | Main feed |
| Web Development (frontend + backend) | `web` | Main feed |
| Engineering Tools & Practices | `eng` | Main feed |
| System Design | `sd` | Main feed |
| AI for Engineers *(proposed)* | `ai` | Main feed (stage 4) |
| Aptitude & Reasoning | `apti` | Own tab; optional low mix into feed |
| Interview Prep | `interview` | Own tab only; never in the main feed |

Start level: **fresher**. Scope widens later (more depth, more domains).

---

## 4. Content model

### 4.1 The concept pack: teach first, then test

Every concept has a **pack of about 12–16 cards in two phases**:

| Phase | What it does | Cards |
|---|---|---|
| **Learn** | Teaches the concept properly, so a beginner understands it before seeing any question: the problem and intuition (**hook**), the real explanation (**concept**), a step-by-step **walkthrough** with visible state, a worked **example**, real tools (**in the wild**), a **comparison**, and a **summary** | 6–8 cards, about 2–3 minutes |
| **Recall** | Makes it stick: definition, why, mechanism, tools, gotcha and scenario questions, scheduled by spaced repetition | 5–8 cards |

Rules: at least half of a pack's words are teaching; every Recall card links (`teach:`) to the Learn card that covers it; nothing is tested that wasn't taught. Full contract: [`CARD-TEMPLATE.md`](CARD-TEMPLATE.md).

### 4.2 Card types (taps only)

| Type | Phase | Interaction | Graded |
|---|---|---|---|
| **Explainer** | Learn | Read (up to ~120 words, bullets allowed), swipe on | No |
| **Steps** (walkthrough) | Learn | Tap through 3–6 steps inside one card; a status line shows the state changing at each step | No |
| **Compare (X vs Y)** | Learn: shown open · Recall: tap to reveal | Small comparison table plus a one-line takeaway | Recall only, self-graded |
| **Flashcard** | Recall | Tap to reveal, then **Didn't know** / **Knew it**; **Explain more** opens a deeper explanation | Self-graded |
| **MCQ** | Recall | Tap one of 3–4 options; correct answer and explanation shown | Auto-graded |
| **True / False** | Recall | Tap True or False; explanation shown | Auto-graded |

After a wrong answer or *Didn't know*, the app offers the linked Learn card again ("Re-learn this"), so a miss always turns into teaching.

A card may contain a very short syntax fact (e.g. a one-line SQL clause) only where the syntax *is* the concept. Never code to read or trace.

### 4.3 Card file format

The full card contract (pack file layout, slots, card types and fields, word limits, writing rules, ID/version rules and the review checklist) is in **[`CARD-TEMPLATE.md`](CARD-TEMPLATE.md)**.

In short: one YAML pack file per concept at `content/<domain>/<concept-id>.yaml`, cards numbered `<concept-id>#NN`, status `draft → reviewed → live`. Only `live` packs reach the feed. Three hand-written example packs set the quality bar:
- [`content/os/os.sync.semaphore.yaml`](../content/os/os.sync.semaphore.yaml)
- [`content/dbms/dbms.indexing.b-tree-index.yaml`](../content/dbms/dbms.indexing.b-tree-index.yaml)
- [`content/net/net.app.dns.yaml`](../content/net/net.app.dns.yaml)

---

## 5. The feed

### 5.1 Memory engine: FSRS

Spaced repetition uses **FSRS** (Free Spaced Repetition Scheduler). Each graded card stores its FSRS state (stability, difficulty, due date). Grades map to FSRS as: *Didn't know / wrong answer* → `Again`, *Knew it / correct answer* → `Good`.

### 5.2 What the feed shows next

The feed is an endless queue built from three sources, **interleaved across domains**:

1. **Due reviews** — Recall cards whose FSRS due date has passed (highest priority). A missed review is followed by its linked Learn card.
2. **New concepts** — the next concept packs, chosen by:
   - tier (core first),
   - learning order within its domain,
   - prerequisites reasonably learned (soft),
   - rotation across domains for interleaving.
   A new concept starts with its **Learn phase as one uninterrupted mini-lesson** (hook → summary, about 2–3 minutes; nothing interleaved inside a lesson). Its Recall cards then join the spaced-repetition queue and come back **interleaved** with other domains.
3. **Never-run-dry fallbacks** — if nothing is due and no new concept fits, the feed draws from: a parallel domain's next concept → early reviews of the weakest cards → "connection" cards linking concepts across domains.

The feed **never ends**. Session length is the user's choice.

Default mix weights (tunable in settings): all main domains equal; Aptitude off or low; Interview never.

### 5.3 Backtracking and navigation

Interleaving must never make it hard to go back:

- **Swipe down** returns to previous cards, like reels.
- Every card shows a **breadcrumb** (`OS › Sync › Semaphore`). Tapping it opens **Focus mode**: that concept's full pack in order, without interleaving.
- **History**: a list of recently seen cards and concepts.
- **Bookmarks**: one tap on any card.
- **Search** reaches any node instantly (§3.2).

---

## 6. App layout

| Tab | Contents |
|---|---|
| **Feed** | The main interleaved scroll |
| **Map** | Browse the syllabus tree, search, see mastery per branch (colour), tiers, history and bookmarks; open Focus mode on any concept |
| **Interview** | The `interview` domain: question-style practice, kept separate from the learning feed |
| **Aptitude** | The `apti` domain on its own |
| **Settings** | Domain mix, notifications, export/import progress |

### Progress (minimal gamification)

- Concept mastery derived from FSRS state of its cards (new / learning / known).
- The Map colours branches by mastery, so you see a tree filling in.
- Optional daily count ("142 cards today"). No streak pressure, no XP.

---

## 7. Content pipeline

Content volume is the main challenge. With teach-first packs the syllabus needs about **7,000 cards**: 506 main-feed concepts (548 including the Aptitude and Interview tabs) × ~14 cards each. At ~1.5 h/day, a mix of lessons (~2–3 min each) and reviews works through very roughly 15–25 new concepts a day, so the first pass through the main feed takes about one to two months.

The pipeline is built: [`pipeline/README.md`](../pipeline/README.md) (`python -m pipeline draft | review | approve | build`).

### 7.1 Flow

```
syllabus/ (concept list)
   │
   ▼
draft      AI drafts one concept pack from the template + concept metadata
   │
   ▼
cross-check   a second model fact-checks: wrong facts, ambiguous MCQs,
   │          wrong "wrong options", outdated tool claims
   ▼
review     owner skims and approves → status: reviewed → live
   │
   ▼
feed       in-app "flag" button sends bad cards back to review
```

Batches are written **one topic at a time, in learning order**, so the earliest parts of the syllabus become usable first.

### 7.2 AI usage rules

- **Drafting:** packs are written by Claude in Claude Code sessions (topic by topic), checked by `python -m pipeline validate`, and approved by the owner. NVIDIA Nemotron 3 Ultra was trialled on 2026-12-09 and dropped: calls took 3–25+ minutes, drafts needed heavy correction, and as a reviewer it missed every factual error in its own draft.
- **Provider-agnostic:** the drafting script talks to an OpenAI-compatible API; the model is a config value. If a free tier changes or disappears, switch models and nothing else changes.
- **Build-time only:** the app never calls an AI model. Cards are plain files owned by the repo.
- **Secrets:** API keys live in local environment variables, never in the repo or the app.
- **Possible later feature:** a tap-only "explain differently" button, behind a small proxy, strictly optional — the app must work fully without it.

---

## 8. Accounts and sync

**Decision:** real accounts with **local-first cloud sync** (option B).

- **Invite-only, max 4 users.** Public sign-up is disabled; the owner creates the accounts.
- **Backend:** the free tier of a hosted auth + database service (Supabase or Firebase; to be chosen with the tech stack). Free tiers are far above what 4 users need.
- **Local-first:** the device copy (IndexedDB) is the primary store, so the app is instant and works fully offline. Changes sync in the background when online, and the cloud copy restores progress on a new device or after iOS clears storage.
- **What syncs (per user):** review state and review log, bookmarks, history, flags, settings. **What doesn't:** cards and syllabus, which are static files shipped with the app and the same for everyone.
- **Isolation:** every row belongs to one user; database access rules stop anyone reading or changing another user's data.
- **Flags from any user** go to the owner's review queue.
- **No AI and no API keys in the app**; the backend stores only progress.

Open: sign-in method (email + password, magic link or Google), shared devices / account switching, and what (if anything) the owner can see of other users.

## 9. Data on the device

| Store | Contents |
|---|---|
| Content (cached) | Syllabus + live cards, shipped with the app, updated on deploy |
| Review state | Per-card FSRS state and review log |
| User state | Bookmarks, history, flags, settings |

Export/import of user state as a single JSON file from day one.

---

## 10. Roadmap (proposed)

| Phase | Scope |
|---|---|
| **0. Design** (now) | This doc + syllabus tree v0, reviewed by the owner |
| **1. Content seed** | Card template finalised; pipeline script; first ~2 domains' packs drafted and reviewed |
| **2. MVP app** | PWA shell, invite-only login and background sync, feed with flashcard/MCQ/T-F/explainer/compare, FSRS, Focus mode, breadcrumbs, swipe-back, offline |
| **3. Map & search** | Tree browser, mastery colours, ID map + full-text search, bookmarks, history |
| **4. Tabs** | Interview and Aptitude tabs; domain mix settings |
| **5. Polish** | Notifications, flag-to-review loop, optional AI "explain differently" |

---

## 11. Open questions

1. Tech stack (see §2) — confirm before Phase 2.
2. Aptitude: off by default in the feed, or a small mix (e.g. 1 in 20 cards)?
3. Accounts details: sign-in method, shared devices, owner visibility (see §8).
4. Final app name and look (colour scheme, light/dark).
5. Interview tab format: same card types, or a dedicated "question → model answer outline" card?
6. Keep the proposed **AI for Engineers** domain (`syllabus/ai.yaml`)?
