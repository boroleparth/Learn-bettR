# Syllabus changelog

## v0.6 — 2026-12-11 (deeper Git, design patterns and system design)

The owner asked for more on Git, design patterns (for normal and AI development) and system design. All three already had packs, so this goes deeper.

**New topic `ai.patterns` — Agentic design patterns (7):** the building blocks; prompt chaining; routing; parallelization; orchestrator-workers; evaluator-optimizer; making LLM calls reliable (retries, fallbacks, caching).

**Added to `oop.patterns` (7):** anti-patterns and pattern overuse; composite; state; template method; chain of responsibility (and middleware); repository; layered and clean architecture.

**Added to `eng.git` (6):** stash; interactive rebase, squash and amend; cherry-pick; reflog recovery; bisect; hooks and pre-commit checks.

**Added to `sd.cases` (7):** search autocomplete; web crawler; video streaming; ride-sharing; ticket booking; payment system; distributed key-value store.

Totals: 568 concepts (526 main feed; 50 brief, 476 full). Tiers: 201 core · 262 important · 105 good.

## v0.5 — 2026-12-10 (agentic AI)

The owner asked for AI and agentic AI to be covered properly: agentic AI is booming and they find it hard to understand. The `ai` domain goes from 22 to 36 concepts and is no longer marked proposed.

**New topic `ai.agents` — Agentic AI (14):** what an agent is; how tool use works; the agent loop; workflows vs agents; context engineering; agent memory; planning and self-correction; Model Context Protocol (MCP); multi-agent systems and subagents; agent frameworks vs plain API calls; guardrails, permissions and human-in-the-loop; why agents fail; evaluating and observing agents; coding agents.

**Moved:** `ai.apps.agents-tools` became `ai.agents.tool-use`; `ai.apps.coding-assistants` became `ai.agents.coding-agents` (now covering how coding agents work, not only using them responsibly).

**Added to `ai.llm` (2):** how LLMs are trained (pretraining, fine-tuning, RLHF); reasoning models.

**Tools added (5):** LangGraph, Model Context Protocol, Agent2Agent (A2A), Claude Code, GitHub Copilot.

Totals: 541 concepts (499 main feed; 50 brief, 449 full). Tiers: 201 core · 249 important · 91 good.

## v0.4 — 2026-12-09 (company-grade tuning, pack depth)

The owner said the syllabus read like a degree, not like what companies use, and that first-year material should be brief.

**Pack depth.** New concept field `depth`. 50 concepts taught before the 2nd year of a CS degree (data representation, logic, language basics, OOP basics and pillars, intro complexity, arrays, lists, stacks, queues, basic recursion, linear/binary search, simple sorts, tree terminology, what a network is) are `brief`: 2–7 card refresher packs. Everything else is `full`.

**Removed: exam material companies don't use (31):** sets and relations; compiler stages; counting/radix sort, heap sort, segment/Fenwick trees, minimum spanning trees; interrupts, kernel types, boot process, PCB; scheduling metrics, FCFS/SJF, round robin, priority and multilevel queues (one practical scheduling concept remains, now `os.process.scheduling`); dining philosophers, Banker's algorithm; logical vs physical addresses, contiguous allocation, fragmentation, segmentation, page tables/TLB; schema vs instance, functional dependencies, BCNF, two-phase locking; LAN/WAN, packet switching, devices by layer, ARP, email protocols.

**Reworded to the practical version:** read-write locks; lightweight threads (Java virtual threads, goroutines); "How the OS shares CPU time".

**Added: what engineers deal with at work (10):** money as decimals or integer cents; dates, times and time zones; good commits and commit messages; regular expressions; linters, formatters and static analysis; load and performance testing; profiling; incidents and postmortems; readable code and code smells; integrating third-party APIs.

Totals: 527 concepts (485 main feed; 50 brief, 435 full). Tiers: 201 core · 238 important · 88 good.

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
