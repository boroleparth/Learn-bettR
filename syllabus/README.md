# Syllabus (v0)

The syllabus is the **tree of everything Learn-bettR teaches**. It lists domains, topics, optional subtopics and concepts, **in learning order**, with the metadata the app needs for ordering, search and filtering. It contains **no cards yet**; cards are written per concept later (see [`docs/DESIGN.md`](../docs/DESIGN.md) §4 and §7).

Level: **fresher**. Depth and breadth grow later.

**v0 size:** 536 concepts — cs 26 · oop 43 · dsa 72 · os 62 · dbms 59 · net 48 · web 69 · eng 66 · sd 50 · apti 23 · interview 18. Tiers: 207 core · 228 important · 101 good.

## Files

| File | Domain | Where it appears |
|---|---|---|
| [`cs.yaml`](cs.yaml) | CS Fundamentals | Main feed |
| [`oop.yaml`](oop.yaml) | Object-Oriented Programming | Main feed |
| [`dsa.yaml`](dsa.yaml) | Data Structures & Algorithms (conceptual) | Main feed |
| [`os.yaml`](os.yaml) | Operating Systems | Main feed |
| [`dbms.yaml`](dbms.yaml) | Databases | Main feed |
| [`net.yaml`](net.yaml) | Computer Networks | Main feed |
| [`web.yaml`](web.yaml) | Web Development (frontend + backend) | Main feed |
| [`eng.yaml`](eng.yaml) | Engineering Tools & Practices | Main feed |
| [`sd.yaml`](sd.yaml) | System Design | Main feed |
| [`apti.yaml`](apti.yaml) | Aptitude & Reasoning | Own tab (secondary) |
| [`interview.yaml`](interview.yaml) | Interview Prep | Own tab only |
| [`tools.yaml`](tools.yaml) | Registry of real-world tools referenced by concepts | — |

## Structure of a domain file

```yaml
domain:
  id: os                      # short, permanent
  title: Operating Systems
  feed: main                  # main | tab
  order: 4                    # suggested position among domains
  summary: One line on what this domain covers and why it matters.

topics:                       # in learning order
  - id: os.sync               # always starts with the domain id
    title: Synchronisation
    concepts:                 # in learning order
      - {id: os.sync.mutex, title: "Mutex", tier: core, prereqs: [os.sync.critical-section], tools: [linux]}

  - id: oop.patterns
    title: Design Patterns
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
| `prereqs` | no | IDs of concepts worth knowing first. **Soft only**: used for suggestions and feed ordering, never to lock anything. May point into other domains |
| `tools` | no | Real-world tools where this concept shows up; IDs from [`tools.yaml`](tools.yaml) |
| `aliases` | no | Other names, abbreviations and search terms |
| `roles` | no | `backend` / `frontend`. Omitted = relevant to everyone |

### ID rules

- IDs are **paths**: `dbms.indexing.b-tree-index` lives under `dbms.indexing`, which lives under `dbms`.
- Cards will be addressed as `<concept-id>#NN`, e.g. `dbms.indexing.b-tree-index#04`.
- IDs are **never reused**. If a node moves, it gets a new ID and a `moved_from: <old id>` entry so old links, history and review state still resolve.

### Ordering

The order of topics in a file, and of concepts inside a topic, **is the recommended learning order**. Reading a file top to bottom should feel like a sensible course.
