# Content pipeline

Turns the [syllabus](../syllabus/README.md) into card packs that follow the [card template](../docs/CARD-TEMPLATE.md), and compiles everything the app loads.

```
syllabus/*.yaml ──draft──▶ content/<domain>/<concept>.yaml  (status: draft)
                              │  automated checks; failures go back to the model to repair
                              ▼
                           review  ── a second model fact-checks; --fix lets the drafter correct it
                              │                                       (status: reviewed)
                              ▼
                           approve ── you read it and approve (straight from draft is fine)
                              │                                       (status: live)
                              ▼
                           build ──▶ build/syllabus.json + build/cards/<domain>.json  (the app's data)
```

| Status | Meaning |
|---|---|
| `draft` | Written by a model (or by hand) and passes the automated checks |
| `reviewed` | Optional: a second model cross-checked it and found no errors |
| `live` | You approved it; only live packs ship to the app |

## Setup

From the repository root:

```bash
pip install -r pipeline/requirements.txt
```

### How packs are made today

Packs are drafted by **Claude in a Claude Code session**, topic by topic in curriculum order, written straight into `content/` and checked with `python -m pipeline validate`. You read them and run `approve`. No API key is needed for this.

### Running it unattended (optional)

`draft`, `review` and `revise` can also call a model directly. [`providers.yaml`](providers.yaml) is set up for Claude through the official SDK: sign in once with `ant auth login`, or set `ANTHROPIC_API_KEY` in your shell or a git-ignored `.env` file. Any OpenAI-compatible host can be added as another provider; switching models is a config change.

A review by the same model that drafted a pack is recorded but doesn't mark it `reviewed` (pass `--allow-self-review` to override): a model checking its own work tends to miss its own mistakes.

## Commands

```bash
python -m pipeline status                      # progress per domain + what to draft next
python -m pipeline validate -v                 # check the syllabus and every pack
python -m pipeline draft --next 5              # draft the next 5 concepts in curriculum order
python -m pipeline draft os.sync               # draft a whole topic (skips existing packs)
python -m pipeline draft os.sync.mutex --force # redraft one concept
python -m pipeline review                      # cross-check every draft
python -m pipeline review os.sync --fix        # cross-check, and let the drafter fix errors
python -m pipeline approve os.sync.mutex       # mark a pack live after reading it
python -m pipeline revise os.sync.mutex --note "card 4 gets X wrong"   # rewrite to fix notes
python -m pipeline build                       # write build/ for the app (live packs only)
python -m pipeline build --include-drafts      # preview everything in the app
python -m pipeline prompt os.sync.mutex        # print the full drafting prompt
python -m pipeline tree                        # rewrite syllabus/TREE.md, a readable outline
```

Selectors are concept IDs or branch prefixes (`os`, `os.sync`, `oop.patterns.creational`). `--tier core` and `--stage 1 2` filter further; `--next N` takes the first N in curriculum order (stage, then the syllabus's learning order).

### No API key? Use any chat

`python -m pipeline prompt <concept>` prints the exact system prompt and user message. Paste them into any model's chat, save the YAML it returns as `content/<domain>/<concept>.yaml`, and run `python -m pipeline validate` to check it.

## What gets checked automatically

Every draft must pass the template's mechanical rules before it is saved; a draft that fails is sent back to the model with the list of problems (up to `--max-repairs`, default 2). A draft that still fails is kept in `reviews/failed/` for a look, and nothing is written to `content/`.

- IDs: `<concept>#NN`, numbered in file order; concept exists in the syllabus
- All Learn cards before Recall cards; slot order; required slots present
- Card types allowed per slot, with their required fields
- Word limits per field (every card fits one phone screen)
- Every Recall card has a valid `teach:` link; recall flashcards have `deeper`
- MCQs have 3–4 options and a valid `answer` index; true/false answers are booleans
- Compare tables are 2–3 columns × 2–5 rows with short cells
- `tools:` and `see:` only use real registry and syllabus IDs
- The Learn phase has more words than the Recall phase; at least one card names real tools

The reviewer then checks what a script can't: facts, that each answer really is right, that every question was taught, that a beginner would understand the lesson, scope and clarity. Its findings are kept in `reviews/<domain>/<concept>.json`.

## Files

| Path | What |
|---|---|
| `pipeline/syllabus.py` | Loads and checks the syllabus tree |
| `pipeline/packs.py` | Pack rules, checks, and writing (keeps the cards exactly as authored) |
| `pipeline/prompts.py` | Drafting, repair, review and fix prompts |
| `pipeline/llm.py` | Providers: Claude (official SDK), OpenAI-compatible hosts, mock |
| `pipeline/workflow.py` | Draft → review → approve for one concept |
| `pipeline/build.py` | Compiles `build/` for the app |
| `tests/test_pipeline.py` | `python -m unittest discover -s tests` (no keys or network needed) |
