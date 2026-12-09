"""Load the syllabus tree and check it against the rules in syllabus/README.md."""
from __future__ import annotations

import re
from pathlib import Path

import yaml

SEGMENT = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
TIERS = ("core", "important", "good")
TIER_RANK = {t: i for i, t in enumerate(TIERS)}
DEPTHS = ("brief", "full")


class Syllabus:
    """The whole tree, flattened into an id -> node map plus ordered children."""

    def __init__(self, syllabus_dir: Path):
        self.dir = Path(syllabus_dir)
        self.errors: list[str] = []
        self.nodes: dict[str, dict] = {}
        self.children: dict[str, list[str]] = {}
        self.concepts: list[str] = []
        self.domains: list[str] = []
        self.tools = {t["id"]: t for t in yaml.safe_load((self.dir / "tools.yaml").read_text())["tools"]}

        loaded = []
        for path in sorted(self.dir.glob("*.yaml")):
            if path.name == "tools.yaml":
                continue
            data = yaml.safe_load(path.read_text())
            loaded.append((data["domain"].get("order", 99), data["domain"]["id"], data, path.name))
        loaded.sort()
        for d_index, (_, domain_id, data, file_name) in enumerate(loaded):
            d = data["domain"]
            sort = f"{d_index + 1:02d}"
            self._add(domain_id, None, sort, {
                "kind": "domain", "title": d["title"], "feed": d.get("feed", "main"),
                "summary": d.get("summary", ""), "file": file_name, "domain": domain_id,
            })
            self.domains.append(domain_id)
            if d.get("feed", "main") not in ("main", "tab"):
                self.errors.append(f"{domain_id}: feed must be main or tab")
            for t_index, topic in enumerate(data.get("topics", [])):
                stage = topic.get("stage")
                if stage not in (1, 2, 3, 4):
                    self.errors.append(f"{topic['id']}: stage must be 1-4")
                self._walk(topic, domain_id, domain_id, stage, f"{sort}.{t_index + 1:02d}", "topic")
        self._check_concepts()

    # ── building ──────────────────────────────────────────────
    def _walk(self, node, parent, domain, stage, sort, kind):
        self._add(node["id"], parent, sort, {"kind": kind, "title": node["title"], "stage": stage, "domain": domain})
        for s_index, sub in enumerate(node.get("subtopics", [])):
            self._walk(sub, node["id"], domain, stage, f"{sort}.{s_index + 1:02d}", "subtopic")
        for c_index, c in enumerate(node.get("concepts", [])):
            self._add(c["id"], node["id"], f"{sort}.{c_index + 1:02d}", {
                "kind": "concept", "title": c.get("title"), "tier": c.get("tier"), "stage": stage,
                "domain": domain, "prereqs": list(c.get("prereqs", [])), "tools": list(c.get("tools", [])),
                "aliases": list(c.get("aliases", [])), "roles": list(c.get("roles", [])),
                "depth": c.get("depth", "full"),
            })
            self.concepts.append(c["id"])

    def _add(self, node_id, parent, sort, node):
        if node_id in self.nodes:
            self.errors.append(f"{node_id}: duplicate id")
            return
        for seg in node_id.split("."):
            if not SEGMENT.match(seg):
                self.errors.append(f"{node_id}: segment '{seg}' must be lowercase kebab-case")
        if parent is not None:
            rest = node_id[len(parent) + 1:]
            if not node_id.startswith(parent + ".") or "." in rest:
                self.errors.append(f"{node_id}: must be '{parent}.<one segment>'")
        node.update(id=node_id, parent=parent, sort=sort,
                    path=(self.nodes[parent]["path"] + [parent]) if parent else [])
        self.nodes[node_id] = node
        self.children.setdefault(node_id, [])
        if parent is not None:
            self.children.setdefault(parent, []).append(node_id)

    def _check_concepts(self):
        for cid in self.concepts:
            c = self.nodes[cid]
            if not isinstance(c["title"], str) or not c["title"]:
                self.errors.append(f"{cid}: missing title")
            if c["depth"] not in DEPTHS:
                self.errors.append(f"{cid}: depth must be brief or full")
            if c["tier"] not in TIERS:
                self.errors.append(f"{cid}: tier must be one of {', '.join(TIERS)}")
            for alias in c["aliases"]:
                if not isinstance(alias, str):
                    self.errors.append(f"{cid}: alias {alias!r} must be a string (quote it)")
            for tool in c["tools"]:
                if tool not in self.tools:
                    self.errors.append(f"{cid}: unknown tool '{tool}' (add it to tools.yaml)")
            for p in c["prereqs"]:
                if p == cid:
                    self.errors.append(f"{cid}: lists itself as a prerequisite")
                elif p not in self.nodes or self.nodes[p]["kind"] != "concept":
                    self.errors.append(f"{cid}: prerequisite '{p}' is not a concept")
                else:
                    pre = self.nodes[p]
                    if pre["domain"] == c["domain"] and pre["sort"] > c["sort"]:
                        self.errors.append(f"{cid}: prerequisite '{p}' comes later in the same domain")
                    if (pre["stage"] or 0) > (c["stage"] or 0):
                        self.errors.append(f"{cid}: prerequisite '{p}' is in a later stage")
        self._check_cycles()

    def _check_cycles(self):
        state: dict[str, int] = {}

        def visit(cid, trail):
            state[cid] = 1
            for p in self.nodes[cid]["prereqs"]:
                if p not in self.nodes or self.nodes[p]["kind"] != "concept":
                    continue
                if state.get(p) == 1:
                    self.errors.append("prerequisite cycle: " + " -> ".join(trail + [p]))
                elif not state.get(p):
                    visit(p, trail + [p])
            state[cid] = 2

        for cid in self.concepts:
            if not state.get(cid):
                visit(cid, [cid])

    # ── queries ───────────────────────────────────────────────
    def unlocks(self, cid: str) -> list[str]:
        return [o for o in self.concepts if cid in self.nodes[o]["prereqs"]]

    def siblings(self, cid: str) -> list[str]:
        parent = self.nodes[cid]["parent"]
        return [s for s in self.children.get(parent, []) if s != cid and self.nodes[s]["kind"] == "concept"]

    def concepts_under(self, node_id: str) -> list[str]:
        if node_id in self.nodes and self.nodes[node_id]["kind"] == "concept":
            return [node_id]
        prefix = node_id + "."
        return [c for c in self.concepts if c.startswith(prefix)]

    def curriculum_order(self) -> list[str]:
        """Concepts in suggested learning order: stage first, then domain and file order."""
        return sorted(self.concepts, key=lambda c: (self.nodes[c]["stage"] or 9, self.nodes[c]["sort"]))

    def breadcrumb(self, cid: str) -> str:
        return " › ".join(self.nodes[n]["title"] for n in self.nodes[cid]["path"] + [cid])
