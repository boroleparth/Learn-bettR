"""Read, check and write concept packs (docs/CARD-TEMPLATE.md v2)."""
from __future__ import annotations

import json
import re
from pathlib import Path

import yaml

from pipeline.syllabus import Syllabus

STATUSES = ("draft", "reviewed", "live")

LEARN_SLOTS = ["hook", "concept", "walkthrough", "example", "in-the-wild", "compare", "summary"]
RECALL_SLOTS = ["what", "why", "how", "tools", "compare", "gotcha", "check", "link"]
ALLOWED_TYPES = {
    ("learn", "hook"): {"explainer"},
    ("learn", "concept"): {"explainer"},
    ("learn", "walkthrough"): {"steps"},
    ("learn", "example"): {"explainer", "steps"},
    ("learn", "in-the-wild"): {"explainer"},
    ("learn", "compare"): {"compare"},
    ("learn", "summary"): {"explainer"},
    ("recall", "what"): {"flashcard"},
    ("recall", "why"): {"flashcard"},
    ("recall", "how"): {"flashcard"},
    ("recall", "tools"): {"flashcard"},
    ("recall", "compare"): {"compare"},
    ("recall", "gotcha"): {"truefalse", "flashcard"},
    ("recall", "check"): {"mcq", "truefalse"},
    ("recall", "link"): {"flashcard"},
}
REQUIRED_LEARN = {"hook", "concept", "walkthrough", "in-the-wild", "summary"}
REQUIRED_RECALL = {"what", "why", "gotcha", "check"}
# Brief packs: first-year material, kept short (CARD-TEMPLATE.md §2).
BRIEF_REQUIRED_LEARN, BRIEF_REQUIRED_RECALL = {"concept"}, {"what"}
BRIEF_MAX_LEARN, BRIEF_MAX_RECALL = 3, 4
REQUIRED_FIELDS = {
    "explainer": ["body"],
    "steps": ["title", "steps", "takeaway"],
    "compare": ["front", "columns", "rows", "takeaway"],
    "flashcard": ["front", "back"],
    "mcq": ["question", "options", "answer", "explain"],
    "truefalse": ["statement", "answer", "explain"],
}
WORD_LIMITS = {"title": 8, "body": 120, "intro": 30, "front": 25, "back": 50, "deeper": 80,
               "takeaway": 30, "question": 35, "statement": 30, "explain": 45}
STEP_TEXT_LIMIT, STEP_STATE_LIMIT, OPTION_LIMIT, CELL_LIMIT = 35, 10, 15, 8

_CODE_SPAN = re.compile(r"`([^`]+)`")
CODE_SPAN_WORDS = 6


def code_snippets(card: dict) -> list[str]:
    """Inline `code` that is really code to read (statements, blocks, long lines), not a name."""
    texts = [v for k, v in card.items() if isinstance(v, str)]
    texts += [s.get("text", "") for s in card.get("steps", []) or [] if isinstance(s, dict)]
    texts += [str(o) for o in card.get("options", []) or []]
    texts += [str(x) for r in card.get("rows", []) or [] if isinstance(r, list) for x in r]
    found = []
    for t in texts:
        for span in _CODE_SPAN.findall(t):
            if any(ch in span for ch in ";{}") or len(span.split()) > CODE_SPAN_WORDS:
                found.append(span)
    return found


_MARKUP = re.compile(r"(?m)[`*]|^\s*(-|\d+\.)\s")


def words(text) -> int:
    return len(_MARKUP.sub(" ", str(text)).split())


def card_words(card: dict) -> int:
    n = sum(words(v) for k, v in card.items() if k in WORD_LIMITS)
    n += sum(words(s.get("text", "")) + words(s.get("state", "")) for s in card.get("steps", []) or [])
    n += sum(words(" ".join(map(str, r))) for r in card.get("rows", []) or [])
    n += sum(words(o) for o in card.get("options", []) or [])
    return n


def strip_fences(text: str) -> str:
    """Remove a ```yaml ... ``` wrapper, any <think> block, and chatter before the pack."""
    text = re.sub(r"(?s)<think>.*?</think>", "", text).strip()
    m = re.search(r"(?s)```(?:ya?ml)?\s*\n(.*?)```", text)
    text = m.group(1) if m else text
    start = re.search(r"(?m)^concept:", text)
    if start:
        text = text[start.start():]
    return text.strip() + "\n"


def prune_tools(text: str, syl: Syllabus) -> str:
    """Drop `tools:` tags a card never names in its own text (models over-tag).

    Works on the text, card by card, so the authored formatting is kept.
    """
    out = []
    for part in re.split(r"(?m)^(?=  - id: )", text):
        m = re.search(r"(?m)^([ \t]+)tools: \[(.*)\][ \t]*(\n|$)", part)
        if not m or not part.startswith("  - id: "):
            out.append(part)
            continue
        rest = (part[: m.start()] + part[m.end():]).lower()
        kept = []
        for tool in (t.strip() for t in m.group(2).split(",") if t.strip()):
            name = str(syl.tools.get(tool, {}).get("name", "")).lower()
            names = {tool.lower(), name, name.split(" (")[0], name.split(" / ")[0]} - {""}
            if any(re.search(r"(?<![\w-])" + re.escape(n) + r"(?![\w-])", rest) for n in names):
                kept.append(tool)
        line = f"{m.group(1)}tools: [{', '.join(kept)}]{m.group(3)}" if kept else ""
        out.append(part[: m.start()] + line + part[m.end():])
    return "".join(out)


def parse(text: str) -> tuple[dict | None, str | None]:
    try:
        data = yaml.safe_load(text)
    except yaml.YAMLError as e:
        return None, f"YAML does not parse: {e}"
    if not isinstance(data, dict):
        return None, "the document must be a YAML mapping with concept, cards, ..."
    return data, None


def validate_pack(pack: dict, syl: Syllabus, expect_concept: str | None = None) -> list[str]:
    """Mechanical checks from CARD-TEMPLATE.md §9. Returns human-readable errors."""
    e: list[str] = []
    cid = pack.get("concept")
    if expect_concept and cid != expect_concept:
        e.append(f"concept must be '{expect_concept}', not '{cid}'")
    if cid not in syl.nodes or syl.nodes[cid]["kind"] != "concept":
        return e + [f"concept '{cid}' is not in the syllabus"]
    if pack.get("status") not in STATUSES:
        e.append(f"status must be one of {', '.join(STATUSES)}")
    for key in ("version", "drafted_by", "sources", "cards"):
        if key not in pack:
            e.append(f"missing top-level field '{key}'")
    if not isinstance(pack.get("sources"), list) or not pack.get("sources"):
        e.append("sources must list where the facts were checked")
    cards = pack.get("cards") or []
    if not isinstance(cards, list) or not cards:
        return e + ["cards must be a non-empty list"]

    brief = syl.nodes[cid].get("depth") == "brief"
    by_id = {c.get("id"): c for c in cards if isinstance(c, dict)}
    numbers, learn_slots, recall_slots = [], set(), set()
    learn_words = recall_words = 0
    seen_recall, last_learn, last_recall = False, -1, -1
    for c in cards:
        if not isinstance(c, dict):
            e.append("every card must be a mapping")
            continue
        i = c.get("id", "?")
        m = re.fullmatch(re.escape(cid) + r"#(\d{2})", str(i))
        if not m:
            e.append(f"{i}: id must be '{cid}#NN'")
            continue
        numbers.append(int(m.group(1)))
        phase, slot, ctype = c.get("phase"), c.get("slot"), c.get("type")
        if (phase, slot) not in ALLOWED_TYPES:
            e.append(f"{i}: phase/slot '{phase}/{slot}' is not allowed")
            continue
        if ctype not in ALLOWED_TYPES[(phase, slot)]:
            allowed = ", ".join(sorted(ALLOWED_TYPES[(phase, slot)]))
            e.append(f"{i}: type '{ctype}' is not allowed for {phase}/{slot} (use {allowed})")
            continue
        for field in REQUIRED_FIELDS[ctype]:
            if c.get(field) in (None, "", []):
                e.append(f"{i}: {ctype} card needs '{field}'")
        if phase == "learn":
            if seen_recall:
                e.append(f"{i}: learn cards must all come before recall cards")
            rank = LEARN_SLOTS.index(slot)
            if slot != "concept":
                if rank < last_learn:
                    e.append(f"{i}: learn slot '{slot}' is out of order ({' > '.join(LEARN_SLOTS)})")
                last_learn = max(last_learn, rank)
            learn_slots.add(slot)
            learn_words += card_words(c)
        else:
            seen_recall = True
            rank = RECALL_SLOTS.index(slot)
            if rank < last_recall:
                e.append(f"{i}: recall slot '{slot}' is out of order ({' > '.join(RECALL_SLOTS)})")
            last_recall = max(last_recall, rank)
            recall_slots.add(slot)
            recall_words += card_words(c)
            teach = c.get("teach")
            if not teach or teach not in by_id or by_id[teach].get("phase") != "learn":
                e.append(f"{i}: teach must name a learn card in this pack (got {teach!r})")
            if ctype == "flashcard" and not c.get("deeper"):
                e.append(f"{i}: recall flashcards need 'deeper' (Explain more)")
        for field, limit in WORD_LIMITS.items():
            if field in c and words(c[field]) > limit:
                e.append(f"{i}: '{field}' has {words(c[field])} words (limit {limit})")
        if ctype == "steps":
            steps = c.get("steps") or []
            if not 3 <= len(steps) <= 6:
                e.append(f"{i}: a walkthrough needs 3-6 steps")
            for n, s in enumerate(steps, 1):
                if not isinstance(s, dict) or not s.get("text"):
                    e.append(f"{i}: step {n} needs 'text'")
                    continue
                if words(s["text"]) > STEP_TEXT_LIMIT:
                    e.append(f"{i}: step {n} text has {words(s['text'])} words (limit {STEP_TEXT_LIMIT})")
                if "state" in s and words(s["state"]) > STEP_STATE_LIMIT:
                    e.append(f"{i}: step {n} state has {words(s['state'])} words (limit {STEP_STATE_LIMIT})")
        if ctype == "mcq":
            opts = c.get("options") or []
            if not 3 <= len(opts) <= 4:
                e.append(f"{i}: an MCQ needs 3-4 options")
            if not isinstance(c.get("answer"), int) or not 0 <= c["answer"] < len(opts):
                e.append(f"{i}: answer must be the 0-based index of the correct option")
            for o in opts:
                if words(o) > OPTION_LIMIT:
                    e.append(f"{i}: option '{o}' is over {OPTION_LIMIT} words")
        if ctype == "truefalse" and not isinstance(c.get("answer"), bool):
            e.append(f"{i}: true/false answer must be true or false")
        if ctype == "compare":
            cols, rows = c.get("columns") or [], c.get("rows") or []
            if not 2 <= len(cols) <= 3 or not 2 <= len(rows) <= 5:
                e.append(f"{i}: a compare table needs 2-3 columns and 2-5 rows")
            for r in rows:
                if not isinstance(r, list) or len(r) != len(cols) + 1:
                    e.append(f"{i}: each row is [label, one cell per column]")
                    continue
                for cell in r[1:]:
                    if words(cell) > CELL_LIMIT:
                        e.append(f"{i}: cell '{cell}' is over {CELL_LIMIT} words")
        for tool in c.get("tools", []) or []:
            if tool not in syl.tools:
                e.append(f"{i}: unknown tool '{tool}'")
        for ref in c.get("see", []) or []:
            if ref not in syl.nodes or syl.nodes[ref]["kind"] != "concept":
                e.append(f"{i}: see '{ref}' is not a concept in the syllabus")
        if "```" in json.dumps(c):
            e.append(f"{i}: code blocks are not allowed")
        for snippet in code_snippets(c):
            e.append(f"{i}: `{snippet[:40]}` is code to read; describe it in words "
                     f"(inline code is only for names, up to {CODE_SPAN_WORDS} words, no ; {{ }})")

    if numbers != list(range(1, len(numbers) + 1)) and pack.get("status") != "live":
        e.append("card numbers must run #01, #02, ... in file order with no gaps or repeats "
                 "(renumber the cards and their teach: links)")
    elif len(set(numbers)) != len(numbers):
        e.append("card numbers must be unique")
    if set(numbers) & set(pack.get("retired") or []):
        e.append("a retired card number is reused")
    need_learn = BRIEF_REQUIRED_LEARN if brief else REQUIRED_LEARN
    need_recall = BRIEF_REQUIRED_RECALL if brief else REQUIRED_RECALL
    if need_learn - learn_slots:
        e.append(f"missing learn slots: {', '.join(sorted(need_learn - learn_slots))}")
    if need_recall - recall_slots:
        e.append(f"missing recall slots: {', '.join(sorted(need_recall - recall_slots))}")
    if brief:
        n_learn = sum(1 for c in cards if isinstance(c, dict) and c.get("phase") == "learn")
        n_recall = sum(1 for c in cards if isinstance(c, dict) and c.get("phase") == "recall")
        if n_learn > BRIEF_MAX_LEARN or n_recall > BRIEF_MAX_RECALL:
            e.append(f"a brief pack has at most {BRIEF_MAX_LEARN} learn and {BRIEF_MAX_RECALL} recall cards "
                     f"(this one has {n_learn} and {n_recall}): keep first-year material short")
        if not ({"check", "gotcha"} & recall_slots):
            e.append("a brief pack needs one check or gotcha question")
    if not brief and learn_words < recall_words:
        e.append(f"learn phase has {learn_words} words but recall has {recall_words}: teach more than you test")
    if syl.nodes[cid]["tools"] and not any(c.get("tools") for c in cards if isinstance(c, dict)):
        names = ", ".join(syl.nodes[cid]["tools"])
        e.append(f"no card is tagged with real tools; the syllabus links this concept to: {names}")
    for c in cards:
        if isinstance(c, dict) and len(c.get("tools") or []) > 5:
            e.append(f"{c.get('id')}: tag at most 5 tools, only ones the card actually names")
    return e


def summary(pack: dict) -> dict:
    cards = [c for c in pack.get("cards") or [] if isinstance(c, dict)]
    learn = [c for c in cards if c.get("phase") == "learn"]
    return {"learn": len(learn), "recall": len(cards) - len(learn),
            "learn_words": sum(map(card_words, learn)),
            "recall_words": sum(card_words(c) for c in cards if c.get("phase") == "recall")}


# ── writing ──────────────────────────────────────────────────
def render(meta: dict, cards_text: str) -> str:
    """Write the pack header ourselves and keep the cards section exactly as authored."""
    flow = lambda xs: "[" + ", ".join(str(x) for x in xs) + "]"
    lines = [
        f"concept: {meta['concept']}",
        f"version: {meta.get('version', 1)}",
        f"status: {meta.get('status', 'draft')}",
        f"drafted_by: {meta.get('drafted_by', 'unknown')}",
        f"reviewed_by: {flow(meta.get('reviewed_by') or [])}",
    ]
    sources = meta.get("sources") or []
    if sources:
        lines.append("sources:")
        lines += [f"  - {json.dumps(str(s), ensure_ascii=False)}" for s in sources]
    else:
        lines.append("sources: []")
    lines.append(f"retired: {flow(meta.get('retired') or [])}")
    return "\n".join(lines) + "\n\n" + cards_text.rstrip() + "\n"


def cards_section(text: str) -> str:
    m = re.search(r"(?m)^cards:[ \t]*$", text)
    if not m:
        raise ValueError("no top-level 'cards:' line")
    return text[m.start():]


def write_pack(path: Path, text: str, **meta_overrides) -> dict:
    """Normalise the header of `text`, apply overrides, write it, and return the parsed pack."""
    data, err = parse(text)
    if err:
        raise ValueError(err)
    meta = {k: data.get(k) for k in ("concept", "version", "status", "drafted_by", "reviewed_by", "sources", "retired")}
    meta.update(meta_overrides)
    out = render(meta, cards_section(text))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(out)
    return yaml.safe_load(out)


def load(path: Path) -> tuple[str, dict]:
    text = path.read_text()
    data, err = parse(text)
    if err:
        raise ValueError(f"{path}: {err}")
    return text, data
