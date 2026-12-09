"""Prompts for drafting, repairing, reviewing and fixing packs.

The system prompts hold only material that is the same for every concept in a batch
(the card template and the example pack), so providers that cache prompts can reuse them.
Everything about the specific concept goes in the user message.
"""
from __future__ import annotations

import json

from pipeline.syllabus import Syllabus

DRAFT_SYSTEM = """TASK: DRAFT
You write concept packs for Learn-bettR, a phone app that replaces mindless scrolling with
short learning cards for people preparing for software engineering jobs and interviews.
The reader is a smart beginner (a fresher). Each pack first TEACHES one concept properly in a
short lesson (the Learn phase), then TESTS it with spaced-repetition questions (the Recall phase).

Follow the card template below exactly: its slots, card types, fields, word limits and writing rules.

<card_template>
{template}
</card_template>

Here is a complete pack that meets the quality bar. Match its depth, tone, structure and accuracy;
write new content for the concept you are given, never copy this one.

<example_pack>
{example}
</example_pack>

How to answer:
- Output ONLY the YAML pack: no code fences, no commentary before or after it.
- Header: concept (as given), version: 1, status: draft, drafted_by: {model},
  reviewed_by: [], sources: (specific, real references: book chapters, official documentation
  pages, RFCs; never invented URLs), retired: [].
- Number cards #01, #02, ... in file order. All learn cards first, then all recall cards.
- Every recall card's `teach:` names the learn card that teaches its answer.
- `tools:` may only use ids from the allowed list you are given, and only for tools the card
  actually names (at most 5 per card). Never tag a tool just to fill the field: if the real-world
  things you name (chips, products, standards) are not in the list, leave `tools:` out; `see:` only ids from the related-concepts list you are given.
- YAML safety: write every prose field (body, back, deeper, explain, takeaway, intro) as a folded
  block scalar (`>`), and put any single-line value that contains `: `, `#`, or starts with `*`,
  `-`, `[`, `{{`, `"` or `'` in double quotes (steps' text and state, MCQ options, table cells).
- Be correct above all. If you are not sure a fact is true for current versions of a tool,
  leave it out or say which version or default you mean.
- Teach only this concept. Prerequisites are assumed known (mention them, don't re-teach them);
  sibling concepts have their own packs (link to them with `see:` instead of teaching them).
- Concepts, not code: no code blocks and nothing that requires reading or tracing code. Inline
  `code` is only for names (a command, config key, class, function or port), never a statement or a
  snippet: describe what code does in words instead.
"""

REVIEW_SYSTEM = """TASK: REVIEW
You are a strict technical reviewer for Learn-bettR, a learning app for software engineering
freshers. You check one concept pack written to the card template below.

<card_template>
{template}
</card_template>

Check, in order of importance:
1. fact: every technical claim is correct and current (tools, defaults, numbers, versions, history).
2. answer: each MCQ has exactly one defensible correct option at the stated index; each true/false
   answer is right; each flashcard back actually answers its front.
3. untaught: every recall question is answerable from the learn card its `teach:` names.
4. teaching: a beginner who reads only the learn cards would understand the concept; the
   walkthrough really shows the mechanism step by step; terms are defined before use.
5. scope: the pack teaches its own concept, not its prerequisites or sibling concepts in depth.
6. clarity: wording is unambiguous, distractors are plausible but clearly wrong, no trick questions.
7. style: plain language, realistic examples, real tools named correctly.

Answer with ONLY a JSON object, no code fences:
{{"verdict": "pass" | "revise",
  "summary": "<one or two sentences>",
  "issues": [{{"card": "<card id, or 'pack'>",
              "severity": "error" | "warning",
              "kind": "fact" | "answer" | "untaught" | "teaching" | "scope" | "clarity" | "style",
              "detail": "<what is wrong>",
              "fix": "<the concrete change to make>"}}]}}

Use "error" for anything that would teach something false, mark a correct answer wrong, test
something untaught, or leave a beginner confused. Use "warning" for improvements.
The verdict is "pass" only if there are no errors. Do not invent problems: an empty issues list
is a fine answer for a good pack.
"""


def draft_system(template: str, example: str, model: str) -> str:
    return DRAFT_SYSTEM.format(template=template, example=example.strip(), model=model)


def review_system(template: str) -> str:
    return REVIEW_SYSTEM.format(template=template)


def concept_context(syl: Syllabus, cid: str) -> str:
    n = syl.nodes[cid]
    t = lambda i: f"{i} ({syl.nodes[i]['title']})"
    lines = [
        f"Concept ID: {cid}",
        f"Title: {n['title']}",
        f"Where it sits: {syl.breadcrumb(cid)}",
        f"Market tier: {n['tier']} (core = every fresher needs it; important = common in interviews; good = useful depth)",
        f"Curriculum stage: {n['stage']} of 4",
        f"Depth: {n.get('depth', 'full')}" + (
            " -> write a BRIEF pack: this is first-year material the reader has likely seen. 1-3 learn cards "
            "(at least one concept card; add a short example or comparison only if it really helps) and 2-4 recall "
            "cards (a what card plus a check or gotcha). No hook or walkthrough needed. Focus on what a working "
            "developer needs to remember and the common interview traps." if n.get("depth") == "brief" else
            " -> write a FULL pack with every required learn and recall slot."),
    ]
    if n["aliases"]:
        lines.append("Also known as: " + ", ".join(map(str, n["aliases"])))
    if n["roles"]:
        lines.append("Most relevant for: " + ", ".join(n["roles"]) + " roles")
    if n["tools"]:
        lines.append("Real tools the syllabus links to it: " + ", ".join(f"{x} ({syl.tools[x]['name']})" for x in n["tools"]))
    pre, sib, unl = n["prereqs"], syl.siblings(cid), syl.unlocks(cid)
    lines.append("Prerequisites (assume known, don't re-teach): " + ("; ".join(map(t, pre)) or "none"))
    lines.append("Sibling concepts with their own packs (don't teach them in depth): " + ("; ".join(map(t, sib)) or "none"))
    lines.append("Concepts that build on this one: " + ("; ".join(map(t, unl)) or "none"))
    related = sorted(set(pre) | set(sib) | set(unl))
    lines.append("Allowed ids for `see:`: " + (", ".join(related) or "none (leave see out)"))
    lines.append("Allowed ids for `tools:`: " + ", ".join(sorted(syl.tools)))
    return "\n".join(lines)


def draft_user(syl: Syllabus, cid: str) -> str:
    return f"Write the pack for this concept.\n\n{concept_context(syl, cid)}\n"


def repair_user(syl: Syllabus, cid: str, pack_text: str, errors: list[str]) -> str:
    bullet = "\n".join(f"- {e}" for e in errors)
    return (
        "TASK: REPAIR\n"
        "This pack failed the template's automated checks. Return the complete corrected pack "
        "(YAML only). Fix every problem listed; keep everything else as it is. When a field is over its "
        "word limit, cut it to about 80% of the limit, not just under it.\n\n"
        f"Problems:\n{bullet}\n\n{concept_context(syl, cid)}\n\n<pack>\n{pack_text.rstrip()}\n</pack>\n"
    )


def fix_user(syl: Syllabus, cid: str, pack_text: str, issues: list[dict]) -> str:
    listed = "\n".join(
        f"- [{i.get('severity')}/{i.get('kind')}] {i.get('card')}: {i.get('detail')} Fix: {i.get('fix')}" for i in issues
    )
    return (
        "TASK: FIX\n"
        "A reviewer found these problems in the pack. Return the complete corrected pack (YAML only). "
        "Fix every error; apply warnings where they clearly help. Keep card ids stable where the card "
        "survives, and keep numbering #01.. in file order.\n\n"
        f"Reviewer's issues:\n{listed}\n\n{concept_context(syl, cid)}\n\n<pack>\n{pack_text.rstrip()}\n</pack>\n"
    )


def review_user(syl: Syllabus, cid: str, pack_text: str) -> str:
    return f"Review this pack.\n\n{concept_context(syl, cid)}\n\n<pack>\n{pack_text.rstrip()}\n</pack>\n"


def parse_review(text: str) -> dict:
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < start:
        raise ValueError("the reviewer did not return a JSON object")
    data = json.loads(text[start:end + 1])
    if data.get("verdict") not in ("pass", "revise") or not isinstance(data.get("issues", []), list):
        raise ValueError("the reviewer's JSON is missing verdict/issues")
    data.setdefault("issues", [])
    if any(i.get("severity") == "error" for i in data["issues"]):
        data["verdict"] = "revise"
    return data
