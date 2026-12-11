# Syllabus (v0.6)

The syllabus is the **tree of everything Learn-bettR teaches**: domains, topics, optional subtopics and concepts, **in learning order**, with the metadata the app needs for ordering, search and filtering. Cards are written per concept in [`content/`](../content/) following [`docs/CARD-TEMPLATE.md`](../docs/CARD-TEMPLATE.md).

Level: **fresher**. Depth and breadth grow later. Changes are logged in [`CHANGELOG.md`](CHANGELOG.md). Topics planned for later are in [`BACKLOG.md`](BACKLOG.md); a readable outline of the whole tree is in [`TREE.md`](TREE.md).

**Size:** 568 concepts (526 in the main feed): 50 **brief** (first-year material) and 476 **full**.

| Domain | File | Concepts | Where it appears |
|---|---|---|---|
| CS Fundamentals | [`cs.yaml`](cs.yaml) | 19 | Main feed |
| Object-Oriented Programming | [`oop.yaml`](oop.yaml) | 49 | Main feed |
| Data Structures & Algorithms (conceptual) | [`dsa.yaml`](dsa.yaml) | 68 | Main feed |
| Operating Systems | [`os.yaml`](os.yaml) | 46 | Main feed |
| Databases | [`dbms.yaml`](dbms.yaml) | 52 | Main feed |
| Computer Networks | [`net.yaml`](net.yaml) | 44 | Main feed |
| Web Development (frontend + backend) | [`web.yaml`](web.yaml) | 70 | Main feed |
| Engineering Tools & Practices | [`eng.yaml`](eng.yaml) | 80 | Main feed |
| System Design | [`sd.yaml`](sd.yaml) | 55 | Main feed |
| AI for Engineers (incl. agentic AI) | [`ai.yaml`](ai.yaml) | 43 | Main feed |
| Aptitude & Reasoning | [`apti.yaml`](apti.yaml) | 24 | Own tab (secondary) |
| Interview Prep | [`interview.yaml`](interview.yaml) | 18 | Own tab only |
| Tool registry | [`tools.yaml`](tools.yaml) | 101 tools | — |

Tiers: 201 core · 262 important · 105 good.

---

## 1. Tree design

### 1.1 Levels

```
Domain            os                          a field of knowledge (one file)
└─ Topic          os.sync                     a chapter; has a stage
   └─ Subtopic    oop.patterns.creational     optional, only for big topics
      └─ Concept  os.sync.semaphore           the learnable unit; owns one card pack
         └─ Card  os.sync.semaphore#04        one screen, one idea
```

Size guidelines:

| Level | Target size | Rule |
|---|---|---|
| Domain | 4–15 topics | One file each |
| Topic | 3–12 concepts | Above ~12, split into subtopics or a second topic. A 1–2 concept topic is fine only as a capstone ("Putting it together") or a genuinely separate skill |
| Concept | 6–10 cards | If a pack needs more than ~12 cards, the concept is really two concepts: split it |

### 1.2 One home per concept

Every concept lives in **exactly one place**. When two domains touch the same idea, it lives where its **mechanism** is taught, and the other domain builds on it through `prereqs` (and cards link to it with `see:`):

| Idea | Lives in | Built on by |
|---|---|---|
| Load balancer (L4/L7) | `net.infra.load-balancer` | `sd.scaling.lb-algorithms` |
| CDN | `net.infra.cdn` | `sd.cases.file-storage` |
| Replication, sharding | `sd.data.*` | — (DBMS teaches WAL and transactions underneath) |
| SQL injection | `web.security.sql-injection` | — |
| Layered backend | `web.backend.layered-backend` | builds on `oop.patterns.architectural.mvc` |
| Encryption basics | `net.crypto.*` | `net.app.https-tls`, `web.auth.password-storage`, `eng.linux.ssh` |

Before adding a concept, search the tree for its title and aliases. If it exists, add a prerequisite link instead of a second copy.

### 1.3 Two kinds of order

1. **Within a domain:** file order is learning order. A concept's prerequisites from the same domain must appear **earlier** in the file.
2. **Across domains: stages.** Every topic has a `stage` from 1 to 4, a global curriculum that lets the interleaved feed mix domains without jumping ahead:

| Stage | Name | What's in it (main feed) | Concepts |
|---|---|---|---|
| **1** | Foundations | Data representation, logic, how programs run · OOP basics and pillars · complexity, arrays, hashing · network basics and layers · Git | 67 |
| **2** | Core CS | Rest of OOP principles · core data structures, recursion, sorting, trees, heaps · all of OS fundamentals · relational DBs, SQL, normalisation, transactions, indexing · IP, TCP/UDP, crypto, HTTP, DNS · browser and frontend fundamentals · Linux · testing · web foundations | 205 |
| **3** | Applied engineering | Design patterns · graphs, greedy, DP · containers vs VMs · ORMs and NoSQL · proxies, CDNs, URL-to-page · frameworks, backend, APIs, auth, web security, performance · Docker/K8s, CI/CD, cloud, team practices | 135 |
| **4** | Systems & beyond | System design · observability · AI for engineers | 78 |

Rule: **a concept may only list prerequisites from its own stage or earlier.** The feed introduces stage *n + 1* concepts once stage *n* is reasonably learned, but, like everything, stages are suggestions, never locks.

### 1.4 Links between concepts

| Link | Where | Meaning | Used for |
|---|---|---|---|
| `prereqs` | concept (syllabus) | "Worth knowing first" | Feed ordering, "Recommended first" banner, the map's flow arrows |
| *unlocks* | computed | Reverse of prereqs | "What this leads to" on a concept page |
| `see` | card (content) | "Related; tap to open" | In-card links, cross-domain connection cards |

Prerequisites are **soft** and kept **minimal**: list only the 1–3 concepts that are directly needed, not everything upstream. Prerequisite chains must never loop.

---

## 2. File format

```yaml
domain:
  id: os                      # short, permanent
  title: Operating Systems
  feed: main                  # main | tab
  order: 4                    # position among domains
  summary: One line on what this domain covers and why it matters.

topics:                       # in learning order
  - id: os.sync               # always starts with the domain id
    title: Synchronisation
    stage: 2                  # 1–4, see §1.3
    concepts:                 # in learning order
      - {id: os.sync.mutex, title: "Mutex (lock)", tier: core, prereqs: [os.sync.critical-section], aliases: [lock]}

  - id: oop.patterns
    title: Design Patterns
    stage: 3
    subtopics:                # optional extra level for big topics
      - id: oop.patterns.creational
        title: Creational patterns
        concepts:
          - {id: oop.patterns.creational.singleton, title: "Singleton", tier: core}
```

### Concept fields

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Permanent hierarchical ID; must start with its parent's ID. Kebab-case segments joined by `.` |
| `title` | yes | Display name; can change freely without changing the ID |
| `tier` | yes | `core` (every fresher needs it) · `important` (common, strengthens a profile) · `good` (useful depth) |
| `prereqs` | no | 1–3 concept IDs worth knowing first; same stage or earlier (§1.3–1.4) |
| `tools` | no | Real-world tools where this concept shows up; IDs from [`tools.yaml`](tools.yaml) |
| `aliases` | no | Other names, abbreviations and search terms (always strings: quote numbers like `"404"`) |
| `roles` | no | `backend` / `frontend`. Omitted = relevant to everyone |
| `depth` | no | `brief` for material taught before the 2nd year of a CS degree (a short refresher pack); omitted = `full` (a complete lesson). See [`docs/CARD-TEMPLATE.md`](../docs/CARD-TEMPLATE.md) §2 |

### ID rules

- IDs are **paths**: `dbms.indexing.b-tree-index` lives under `dbms.indexing`, which lives under `dbms`.
- Cards are addressed as `<concept-id>#NN`.
- Until content goes **live**, IDs may still be renamed freely. After that, IDs are **never reused**; a moved node gets a new ID plus `moved_from: <old id>` so history and review state still resolve.

---

## 3. The compiled index (how the app searches the tree)

The YAML files are for humans. At build time they are compiled into one `syllabus.json` that the app loads and caches offline. Shape:

```jsonc
{
  "version": "0.2",
  "nodes": {                                    // hash map: id → node, O(1) lookup
    "os.sync.semaphore": {
      "kind": "concept",                        // domain | topic | subtopic | concept
      "title": "Semaphore (binary and counting)",
      "parent": "os.sync",
      "path": ["os", "os.sync"],                // breadcrumb
      "sort": "04.05.06",                       // domain.topic.concept order → global learning order
      "stage": 2, "tier": "core",
      "tools": [], "aliases": ["counting lock"],
      "prereqs": ["os.sync.mutex"],
      "unlocks": ["os.sync.mutex-vs-semaphore", "os.sync.producer-consumer", "..."],
      "cards": 11                               // live cards in its pack
    }
  },
  "children": { "os.sync": ["os.sync.race-condition", "..."] },   // ordered, for the Map
  "byTool":  { "postgresql": ["dbms.indexing.b-tree-index", "..."] },
  "byTier":  { "core": ["..."] },
  "byStage": { "1": ["..."] },
  "tools":   { "postgresql": {"name": "PostgreSQL", "category": "database"} }
}
```

- **Jump to anything:** `nodes[id]`.
- **Whole branch:** every ID with prefix `os.sync.`; `sort` keys make it one contiguous range.
- **Facets:** `byTool`, `byTier`, `byStage` are precomputed inverted indexes.
- **Text search:** the app builds a full-text index over titles, aliases, tools and card text when it loads the data, so search is instant and offline.

Generated by `python -m pipeline build` (see [`pipeline/README.md`](../pipeline/README.md)).

---

## 4. Checks every change must pass

Mechanical (to be automated in the content pipeline):
- Every ID is unique, kebab-case, and starts with its parent's ID
- Every `prereqs` and `tools` entry resolves; no prerequisite cycles
- Same-domain prerequisites appear earlier in the file
- No prerequisite from a later stage
- `tier` and `stage` present and valid; aliases are strings

Editorial (reviewer):
- One home per concept (§1.2); title and aliases searched first
- Concept is market-relevant for its tier
- Topic and concept sizes within §1.1 guidelines
