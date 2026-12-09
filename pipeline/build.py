"""Compile the syllabus and the live packs into the JSON files the app loads.

build/syllabus.json  the tree as an id -> node map plus ordered children and facet indexes
                     (shape: syllabus/README.md §3). Full-text search is built by the app at
                     load time from titles, aliases and tools.
build/cards/<domain>.json  every pack with the chosen statuses, keyed by concept id.
"""
from __future__ import annotations

import json

from pipeline import packs
from pipeline.repo import Repo
from pipeline.syllabus import Syllabus


def build(repo: Repo, syl: Syllabus, statuses=("live",)) -> dict:
    out_cards: dict[str, dict] = {}
    card_counts: dict[str, int] = {}
    for path in sorted(repo.content_dir.glob("*/*.yaml")):
        _, data = packs.load(path)
        cid = data.get("concept")
        if data.get("status") not in statuses or cid not in syl.nodes:
            continue
        if packs.validate_pack(data, syl, cid):
            raise SystemExit(f"{path}: fails checks; run `python -m pipeline validate`")
        out_cards.setdefault(syl.nodes[cid]["domain"], {})[cid] = data
        card_counts[cid] = len(data["cards"])

    unlocks: dict[str, list[str]] = {}
    for cid in syl.concepts:
        for p in syl.nodes[cid]["prereqs"]:
            unlocks.setdefault(p, []).append(cid)

    nodes, by_tool, by_tier, by_stage = {}, {}, {}, {}
    for nid, n in syl.nodes.items():
        node = {k: n[k] for k in ("kind", "title", "parent", "path", "sort") if k in n}
        for k in ("stage", "tier", "depth", "feed", "summary", "tools", "aliases", "roles", "prereqs"):
            if n.get(k) not in (None, [], ""):
                node[k] = n[k]
        if n["kind"] == "concept":
            node["aliases"] = [str(a) for a in n["aliases"]]
            node["unlocks"] = unlocks.get(nid, [])
            node["cards"] = card_counts.get(nid, 0)
            for t in n["tools"]:
                by_tool.setdefault(t, []).append(nid)
            by_tier.setdefault(n["tier"], []).append(nid)
            by_stage.setdefault(str(n["stage"]), []).append(nid)
        nodes[nid] = node

    index = {
        "version": "0.2",
        "domains": syl.domains,
        "nodes": nodes,
        "children": {k: v for k, v in syl.children.items() if v},
        "byTool": by_tool, "byTier": by_tier, "byStage": by_stage,
        "tools": {k: {"name": v["name"], "category": v["category"]} for k, v in syl.tools.items()},
    }
    repo.build_dir.mkdir(parents=True, exist_ok=True)
    (repo.build_dir / "syllabus.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")))
    cards_dir = repo.build_dir / "cards"
    cards_dir.mkdir(exist_ok=True)
    for old in cards_dir.glob("*.json"):
        old.unlink()
    for domain, items in out_cards.items():
        (cards_dir / f"{domain}.json").write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")))
    return {"concepts": len(syl.concepts), "packs": len(card_counts), "cards": sum(card_counts.values())}
