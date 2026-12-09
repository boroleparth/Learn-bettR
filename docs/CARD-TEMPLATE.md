# Card Template & Writing Guide (v1)

> This is the contract for every card in Learn-bettR, whether a person or an AI model writes it. The three hand-written packs in [`content/`](../content/) are the **quality bar**: new packs should read like them.
> Related: [`DESIGN.md`](DESIGN.md) §4 (content model), §7 (pipeline) · [`syllabus/`](../syllabus/README.md)

---

## 1. Files

- One **pack file** per concept: `content/<domain>/<concept-id>.yaml`
  e.g. `content/dbms/dbms.indexing.b-tree-index.yaml`
- The file name is the full concept ID, so `grep`/search by ID always finds it.
- A concept with no file simply has no cards yet.

## 2. Pack file structure

```yaml
concept: os.sync.semaphore          # must exist in syllabus/
version: 1                          # bump on any content change
status: draft                       # draft | reviewed | live
drafted_by: human                   # human | <model id>
reviewed_by: []                     # e.g. [nemotron-3-ultra, owner]
sources:                            # where facts were checked (docs, books, man pages)
  - "Operating System Concepts (Silberschatz), ch. 6"
retired: []                         # card numbers removed from this pack; never reused
cards:
  - id: os.sync.semaphore#01
    slot: explainer
    type: explainer
    ...
```

Only packs with `status: live` reach the app.

## 3. Slots: what each card is *for*

A pack follows this order. Slots marked ★ are required; the rest are used when the concept needs them. A typical pack is **8 to 10 cards**.

| Order | Slot | Purpose | Allowed types |
|---|---|---|---|
| 1 | ★ `explainer` | Plain-words intro: what it is and the intuition, often an analogy | explainer |
| 2 | ★ `what` | Crisp definition you should be able to say in an interview | flashcard |
| 3 | ★ `why` | The problem it solves; what breaks without it | flashcard |
| 4 | ★ `how` (1–3) | The mechanism, one step or property per card | flashcard, explainer |
| 5 | ★ `in-the-wild` (1–2) | Where real tools use it; must tag `tools:` | flashcard |
| 6 | `compare` | X vs Y, or with vs without; the trade-off | compare |
| 7 | ★ `gotcha` | A common misconception or interview trap | truefalse, flashcard |
| 8 | ★ `check` (1–2) | Tests understanding of the whole pack | mcq, truefalse |
| — | `link` | Connects this concept to another (used by the feed's fallback) | flashcard |

## 4. Card types and fields

Every card has `id`, `slot`, `type`. Optional on any card: `tools: [...]` (IDs from [`syllabus/tools.yaml`](../syllabus/tools.yaml)) and `see: [...]` (related concept IDs, shown as tappable links).

### explainer — read, then swipe
```yaml
- id: net.app.dns#01
  slot: explainer
  type: explainer
  title: The internet's phonebook        # optional, ≤ 8 words
  body: >                                # ≤ 70 words
    ...
```
Not graded. Marks the concept as "introduced".

### flashcard — tap to reveal, then *Didn't know* / *Knew it*
```yaml
- id: os.sync.semaphore#02
  slot: what
  type: flashcard
  front: What is a semaphore?            # ≤ 25 words, a real question
  back: >                                # ≤ 50 words
    ...
```

### compare — tap to reveal a table, then *Didn't know* / *Knew it*
```yaml
- id: os.sync.semaphore#08
  slot: compare
  type: compare
  front: Mutex vs semaphore?             # ≤ 15 words
  columns: [Mutex, Semaphore]            # 2–3 columns
  rows:                                  # 2–5 rows; label + one cell per column
    - [Threads allowed in, "1", "Up to N"]
  takeaway: >                            # ≤ 30 words, the one-line lesson
    ...
```
Cells ≤ 8 words each, so the table fits a phone screen.

### mcq — tap an option, auto-graded
```yaml
- id: dbms.indexing.b-tree-index#10
  slot: check
  type: mcq
  question: ...                          # ≤ 35 words
  options: [..., ..., ..., ...]          # 3–4 options, each ≤ 15 words
  answer: 2                              # 0-based index of the correct option
  explain: >                             # ≤ 45 words; why right AND why the trap is wrong
    ...
```
The app shuffles options when showing them, so `answer` refers to the order in the file.

### truefalse — tap True or False, auto-graded
```yaml
- id: net.app.dns#09
  slot: gotcha
  type: truefalse
  statement: ...                         # ≤ 30 words, a single claim
  answer: false
  explain: >                             # ≤ 45 words
    ...
```

## 5. Formatting allowed inside text

A small Markdown subset, nothing else:
- `**bold**` for the key term (at most 2–3 per card)
- `*italic*` sparingly
- `` `inline code` `` only for **names**: commands, config keys, class names, ports (`fork()`, `CREATE INDEX`, `java.util.concurrent.Semaphore`)
- Line breaks and short `- ` bullet lists (max 4 bullets)

**Not allowed:** code blocks, images (for now), links to external sites, tables outside `compare` cards.

## 6. Writing rules

### Content
1. **One idea per card.** If the back needs "also…", split it.
2. **Concepts, not code.** No card requires reading or tracing code. A one-line syntax fact is allowed only when the syntax *is* the concept (e.g. `WHERE` vs `HAVING`).
3. **Ground it in real tools.** Every pack has at least one `in-the-wild` card naming real, widely used tools, tagged in `tools:`.
4. **Interview-ready wording.** The `what` card's back should be something you could say out loud in an interview.
5. **Correct and current.** Every fact must be verifiable; list sources in `sources:`. If something varies by tool or version, say which ("in PostgreSQL…", "by default…").
6. **No orphan jargon.** Every term used must be either common knowledge, defined in the same pack, or from a prerequisite concept (add it to `see:` if helpful).
7. **Neutral examples.** Example data uses generic names and values.

### Questions
8. **Fronts are real questions**, not fill-in-the-blank sentences with the answer hidden.
9. **The answer must be unambiguous.** One correct option; no "all of the above" / "none of the above"; no trick wording or double negatives.
10. **Distractors are plausible**: real misconceptions, not obviously silly options. Keep options similar in length so length doesn't give the answer away.
11. **Always explain.** MCQ and true/false `explain` says why the answer is right and why the tempting wrong answer is wrong.
12. **Gotchas target real misconceptions**: things candidates actually get wrong in interviews.

### Style
13. Plain, friendly English. Short sentences. Second person ("you") is fine.
14. British or American spelling is fine, but consistent within a pack.
15. Respect the word limits above: the card must fit one phone screen without scrolling.

## 7. IDs and versions

- Card IDs are `<concept-id>#NN`, numbered in pack order from `01`.
- **Once a pack is `live`, card numbers are permanent.** New cards take the next free number (order in the file is what the app shows, not the number). Removed cards go into `retired:` and their numbers are never reused, so review history never points at the wrong card.
- **Small fix** (typo, clearer wording, same meaning): edit in place, bump `version`. Review progress is kept.
- **Meaning change** (different question or answer): retire the old card and add a new number. Review progress starts fresh for that card.

## 8. Review checklist

A pack moves `draft → reviewed → live` only when all of these hold:

- [ ] `concept` exists in the syllabus; every `id` starts with it; numbers are unique
- [ ] All ★ slots present, in the order of §3
- [ ] Every card within its word limits and fits one screen
- [ ] No code to read or trace; formatting only from §5
- [ ] At least one `in-the-wild` card with real `tools:` tags from the registry
- [ ] Each MCQ has exactly one correct answer, plausible distractors, and an `explain`
- [ ] Facts checked against `sources:`; tool-specific claims say which tool
- [ ] Reads well on its own when interleaved between cards from other domains

Validation of the mechanical rules (IDs, slots, limits, `answer` ranges, tool tags) will be automated by a script in the content pipeline; the judgement rules are the reviewer's job.
