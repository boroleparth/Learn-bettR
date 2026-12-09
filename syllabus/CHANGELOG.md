# Syllabus changelog

## v0.3 — 2026-12-09 (developer focus)

The owner wants software-development concepts, not hardware. Removed:
- Topic `cs.computer` (How a computer works): `von-neumann`, `cpu-basics`, `memory-hierarchy`, `cpu-cache-locality`, `storage-devices`, `cpu-vs-gpu` (their draft packs were deleted)
- `cs.data.endianness`, `os.storage.raid`

Prerequisites that pointed at them now point at the nearest software concept or nothing. Developer-relevant takeaways remain in `sd.basics.latency-numbers` and `dsa.linked.array-vs-linked-list`.

Totals: 548 concepts (506 main feed). Tiers: 202 core · 240 important · 106 good.

## v0.2 — 2026-12-09 (curation pass)

Structural audit of v0 (one home per concept, ordering, coverage), plus the tree design rules in [`README.md`](README.md) §1.

### Tree design
- **Stages added**: every topic now has `stage: 1–4` (Foundations → Core CS → Applied → Systems & beyond), a global curriculum for the interleaved feed. Prerequisites may only point to the same or an earlier stage; all violations fixed.
- **Rules written down**: level sizes, one-home rule, two kinds of order, link types, compiled `syllabus.json` index shape (README §1–§4).

### One home per concept (duplicates merged)
| Removed | Now taught in |
|---|---|
| `oop.patterns.architectural.layered` | `web.backend.layered-backend` |
| `dbms.scaling.replication`, `dbms.scaling.partitioning-sharding` (topic removed) | `sd.data.replication`, `sd.data.sharding` (retitled to cover both) |
| `sd.scaling.load-balancing` | `net.infra.load-balancer` |
| `sd.caching.cdn-in-design` | `net.infra.cdn` |
| `dbms.apps.sql-injection-prepared` | `web.security.sql-injection` (now "SQL injection and prepared statements") |

`sd.basics.latency-throughput` was retitled "Latency percentiles (p50, p99) and tail latency" so it no longer repeats `net.basics.bandwidth-latency`.

### Ordering fixes
- New topic **`net.crypto`** (Cryptography essentials) placed before `net.app`, holding `symmetric-asymmetric`, `hashing-vs-encryption` and `certificates` (previously in `net.security`, which came *after* HTTPS/TLS that needs them). `net.security` keeps firewalls, VPNs and attacks.
- `eng.linux` moved to stage 2 (after OS basics); `web.foundations` to stage 2 (after HTTP); `web.backend` to stage 3 (after proxies and MVC).

### Coverage added
- `os.sync.thread-safety` — thread safety, immutability, concurrent collections
- `net.journey.debugging-a-request` — ping, DNS lookup, curl, DevTools network tab
- `eng.process.debugging` — debugging methodically
- `apti.di.caselets-data-sufficiency`
- `web.backend.config-env` now builds on `eng.linux.env-vars`
- **New domain `ai` — AI for Engineers (proposed, 22 concepts, stage 4)**: ML foundations, how LLMs work (tokens, hallucinations, embeddings), building with AI (LLM APIs, vector databases, RAG, agents, AI security, using coding assistants responsibly). Added because basic AI/LLM literacy is now widely expected of software engineers. Remove `ai.yaml` if not wanted.
- Tool registry: +7 AI tools (PyTorch, Hugging Face, Ollama, OpenAI API, Claude API, LangChain, pgvector).
- Domain order: Aptitude → 11, Interview → 12.

### Totals
v0: 536 concepts → v0.2: 556 concepts (514 main feed). Tiers: 205 core · 241 important · 110 good.

## v0 — 2026-12-09
Initial fresher syllabus: 11 domains, 536 concepts.
