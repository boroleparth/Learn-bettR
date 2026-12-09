# Card Template & Writing Guide (v2)

> The contract for every card in Learn-bettR, whoever writes it (a person or an AI model). The three hand-written packs in [`content/`](../content/) are the **quality bar**: new packs should read like them.
> Related: [`DESIGN.md`](DESIGN.md) §4 (content model), §5 (feed), §7 (pipeline) · [`syllabus/`](../syllabus/README.md)
>
> **v2 change:** packs now **teach first, then test**. v1 packs were mostly quiz cards with a three-line intro, which only works if you already half-know the topic.

---

## 1. Files

- One **pack file** per concept: `content/<domain>/<concept-id>.yaml`
  e.g. `content/dbms/dbms.indexing.b-tree-index.yaml`
- The file name is the full concept ID, so search by ID always finds it.
- A concept with no file simply has no cards yet.

## 2. A pack has two phases

| Phase | Purpose | How the app uses it |
|---|---|---|
| **Learn** | *Teach the concept properly*: intuition, a real explanation, how it works step by step, a worked example, where it's used, a summary | Shown **in order, as one short lesson** the first time you meet the concept (about 2–3 minutes). Not graded. Always available again in Focus mode. |
| **Recall** | *Make it stick*: questions that check and strengthen memory | Scheduled by spaced repetition and **interleaved** with other domains. Each answer has an "Explain more" and links back to the Learn card that teaches it. **Getting one wrong re-shows that Learn card.** |

Rules of thumb:
- **The Learn phase must be enough on its own.** Someone who has never heard of the concept should understand it after the Learn cards, before seeing a single question.
- **At least half of the pack's words are in the Learn phase.**
- **Every Recall question is answerable from the Learn phase.** No question tests something that was never taught.

### Depth: brief or full

Each concept in the syllabus has a `depth`:

| Depth | For | Pack |
|---|---|---|
| **full** (default) | Everything beyond first-year CS: the concepts that matter for jobs and interviews | The complete pack described below: all required Learn and Recall slots, about 12–16 cards |
| **brief** | Material taught before the 2nd year of a CS degree (binary, Boolean logic, classes and objects, stacks and queues, binary search, ...) | A refresher: 1–3 Learn cards (at least one `concept`; a short example or comparison only if it really helps) and 2–4 Recall cards (a `what` plus a `check` or `gotcha`). No hook or walkthrough needed |

Brief packs focus on what a working developer needs to remember and the common interview traps, not on teaching from scratch.

## 3. Pack file structure

```yaml
concept: os.sync.semaphore          # must exist in syllabus/
version: 2                          # bump on any content change
status: draft                       # draft | reviewed | live
drafted_by: human                   # human | <model id>
reviewed_by: []                     # e.g. [owner]
sources:                            # where facts were checked
  - "Operating System Concepts (Silberschatz), ch. 6"
retired: []                         # card numbers removed from this pack; never reused
cards:                              # all Learn cards first, then all Recall cards
  - id: os.sync.semaphore#01
    phase: learn
    slot: hook
    type: explainer
    ...
```

Only packs with `status: live` reach the app.

## 4. Slots: what each card is *for*

Cards appear in the order below. ★ = required. A typical pack is **6–8 Learn cards + 5–8 Recall cards** (about 12–16 cards; a Learn card takes about 20–40 seconds to read, a Recall card about 5–10).

### Learn phase

| Slot | Purpose | Type |
|---|---|---|
| ★ `hook` | The problem and the intuition, usually through an everyday analogy. Why should you care? | explainer |
| ★ `concept` (1–3) | The real explanation in plain words: what it is, its parts, the key terms (each term defined the first time it appears). Concept cards may also come after the walkthrough or example, wherever the explanation flows best | explainer |
| ★ `walkthrough` | The mechanism, step by step, with the state shown at each step | steps |
| `example` | One concrete, realistic scenario worked through from start to finish | explainer or steps |
| ★ `in-the-wild` | Where real, widely used tools use it, and what that looks like on the job | explainer |
| `compare` | How it differs from the closest alternative; the trade-off | compare (shown open) |
| ★ `summary` | "Remember this": the 3–5 facts that matter most | explainer (bullets) |

### Recall phase

| Slot | Purpose | Type |
|---|---|---|
| ★ `what` | Crisp definition you could say in an interview | flashcard |
| ★ `why` | The problem it solves | flashcard |
| `how` (1–2) | A key mechanism detail | flashcard |
| `tools` | A fact about a real tool | flashcard |
| `compare` | The same comparison, now hidden behind a reveal | compare |
| ★ `gotcha` | A common misconception or interview trap | truefalse or flashcard |
| ★ `check` (1–2) | Applies the concept to a scenario | mcq or truefalse |
| `link` | Connects this concept to another (used by the feed's fallback) | flashcard |

## 5. Card types and fields

Every card has `id`, `phase`, `slot`, `type`. Optional on any card: `tools: [...]` (IDs from [`syllabus/tools.yaml`](../syllabus/tools.yaml)) and `see: [...]` (related concept IDs, shown as tappable links).

Every **Recall** card also has:
- `teach: <card id>` (required): the Learn card that teaches this. The app re-shows it after a wrong answer, and "Explain more" links to it.
- `deeper` (required on flashcards, optional elsewhere, ≤ 80 words): the extra explanation shown under "Explain more".

### explainer: read, then swipe on (Learn)
```yaml
- id: os.sync.semaphore#02
  phase: learn
  slot: concept
  type: explainer
  title: What a semaphore really is      # ≤ 8 words
  body: >                                # ≤ 120 words
    ...
```

### steps: a walkthrough you tap through inside one card (Learn)
```yaml
- id: os.sync.semaphore#03
  phase: learn
  slot: walkthrough
  type: steps
  title: Watch a semaphore work          # ≤ 8 words
  intro: >                               # ≤ 30 words, the setup
    ...
  steps:                                 # 3–6 steps
    - text: Thread A calls wait(). 2 > 0, so it enters and the count drops.   # ≤ 35 words
      state: "count: 1 · inside: A · waiting: none"                           # ≤ 10 words, shown as a status line
    - ...
  takeaway: >                            # ≤ 30 words, shown after the last step
    ...
```
Each tap moves to the next step; the `state` line updates, so you can watch the mechanism happen.

### compare: a small table (Learn: shown open · Recall: tap to reveal, then self-grade)
```yaml
- id: os.sync.semaphore#06
  phase: learn
  slot: compare
  type: compare
  front: Mutex vs semaphore              # ≤ 15 words
  columns: [Mutex, Semaphore]            # 2–3 columns
  rows:                                  # 2–5 rows; label + one cell per column, cells ≤ 8 words
    - [Threads allowed in, "1", "Up to N (the count)"]
  takeaway: >                            # ≤ 30 words
    ...
```

### flashcard: tap to reveal, then *Didn't know* / *Knew it* (Recall)
```yaml
- id: os.sync.semaphore#08
  phase: recall
  slot: what
  type: flashcard
  front: What is a semaphore?            # ≤ 25 words, a real question
  back: >                                # ≤ 50 words, the answer you'd say out loud
    ...
  deeper: >                              # ≤ 80 words, shown under "Explain more"
    ...
  teach: os.sync.semaphore#02
```

### mcq: tap an option, auto-graded (Recall)
```yaml
- id: dbms.indexing.b-tree-index#14
  phase: recall
  slot: check
  type: mcq
  question: ...                          # ≤ 35 words
  options: [..., ..., ..., ...]          # 3–4 options, each ≤ 15 words
  answer: 2                              # 0-based index of the correct option
  explain: >                             # ≤ 45 words; why right AND why the tempting wrong one is wrong
    ...
  teach: dbms.indexing.b-tree-index#04
```
The app shuffles options when showing them; `answer` refers to the order in the file.

### truefalse: tap True or False, auto-graded (Recall)
```yaml
- id: net.app.dns#11
  phase: recall
  slot: gotcha
  type: truefalse
  statement: ...                         # ≤ 30 words, a single claim
  answer: false
  explain: >                             # ≤ 45 words
    ...
  teach: net.app.dns#01
```

## 6. Formatting allowed inside text

A small Markdown subset, nothing else:
- `**bold**` for key terms (at most 3–4 per card)
- `*italic*` sparingly
- `` `inline code` `` only for **names**: commands, config keys, class names, ports (`fork()`, `CREATE INDEX`, `java.util.concurrent.Semaphore`)
- Line breaks and short `- ` bullet lists (max 5 bullets)

**Not allowed:** code blocks, images (for now; diagrams come from `steps` states and `compare` tables), links to external sites, tables outside `compare` cards.

## 7. Writing rules

### Teaching (Learn phase)
1. **Start from the problem, not the definition.** The hook says what goes wrong without this concept.
2. **Explain like a good senior engineer to a smart beginner.** Plain words, short sentences, no hand-waving. Define every term the first time you use it.
3. **Show the mechanism.** Every pack has a step-by-step walkthrough with visible state, so you see it work, not just read about it.
4. **Make it concrete.** Use realistic numbers and situations ("a pool of 10 connections, 11 requests arrive"), not abstract "resource X".
5. **Ground it in real jobs.** The `in-the-wild` card names real, widely used tools and says what you'd actually see or do with them.
6. **End with the summary.** The 3–5 facts you'd want to remember a month from now.

### Content
7. **One idea per card.** If a card needs "also…", split it.
8. **Concepts, not code.** No card requires reading or tracing code. A one-line syntax fact is allowed only when the syntax *is* the concept (e.g. `WHERE` vs `HAVING`).
9. **Correct and current.** Every fact must be verifiable; list sources in `sources:`. If something varies by tool or version, say which ("in PostgreSQL…", "by default…").
10. **Neutral examples.** Example data uses generic names and values.

### Questions (Recall phase)
11. **Only test what was taught.** Every Recall card has a `teach:` link to the Learn card that covers it.
12. **Fronts are real questions**, not fill-in-the-blank sentences.
13. **The answer must be unambiguous.** One correct option; no "all of the above" / "none of the above"; no trick wording or double negatives.
14. **Distractors are plausible**: real misconceptions, similar in length to the answer.
15. **Always explain.** `explain` says why the answer is right and why the tempting wrong answer is wrong; `deeper` adds understanding, not repetition.
16. **Gotchas target real misconceptions**: things candidates actually get wrong in interviews.

### Style
17. Plain, friendly English. Second person ("you") is fine. Consistent spelling within a pack.
18. Respect the word limits: every card must fit one phone screen without scrolling.

## 8. IDs and versions

- Card IDs are `<concept-id>#NN`. Until a pack is live, number them in file order from `01`.
- **Once a pack is `live`, card numbers are permanent.** New cards take the next free number (file order is what the app shows, not the number). Removed cards go into `retired:` and their numbers are never reused, so review history never points at the wrong card.
- **Small fix** (typo, clearer wording, same meaning): edit in place, bump `version`. Review progress is kept.
- **Meaning change** (different question or answer): retire the old card and add a new number. Review progress starts fresh for that card.

## 9. Review checklist

A pack moves `draft → reviewed → live` only when all of these hold:

- [ ] `concept` exists in the syllabus; every `id` starts with it; numbers are unique
- [ ] All Learn cards come before all Recall cards; all ★ slots present
- [ ] **A beginner understands the concept from the Learn cards alone**
- [ ] The walkthrough shows the mechanism step by step with visible state
- [ ] At least half the pack's words are in the Learn phase
- [ ] Every Recall card has a valid `teach:` link, and its answer is covered by that card
- [ ] Every card within its word limits and fits one screen
- [ ] No code to read or trace; formatting only from §6
- [ ] Real tools named; tagged (`tools:`) only with registry tools the card actually names
- [ ] Each MCQ has exactly one correct answer, plausible distractors, and an `explain`
- [ ] Facts checked against `sources:`; tool-specific claims say which tool

Statuses: `draft` = written and passes the automated checks · `reviewed` = a second model cross-checked it and found no errors · `live` = the owner approved it (only live packs ship).

The mechanical rules (IDs, phase order, required slots, word limits, `teach` links, `answer` ranges, tool tags) are checked by `python -m pipeline validate`; the judgement rules are the reviewer's job. See [`pipeline/README.md`](../pipeline/README.md).
