# Syllabus backlog: future additions

Topics that are **not in the syllabus yet** but matter for developers in real company roles. They come from an onboarding review of the tree on 2026-12-10 (the question: *what will a new joiner hit in their first months that the syllabus doesn't prepare them for?*).

When an item is added to `syllabus/*.yaml`, tick it here, note the concept ID it became, and log it in [`CHANGELOG.md`](CHANGELOG.md).

**Priority:** critical = every new joiner hits it early · important = common in the role · good = useful depth
**Where:** the domain/topic it would most likely join (new domains are marked *new*)

---

## 1. Everyone, in their first weeks

| | Topic | Why it matters | Priority | Where |
|---|---|---|---|---|
| [ ] | Reading an unfamiliar codebase: finding entry points, tracing a request | Day-one task in every job | critical | eng · How teams work |
| [ ] | Local dev setup and build tools (Maven/Gradle, npm/pnpm, pip/venv/Poetry) | "It doesn't build on my machine" is the most common first-week blocker; package managers are covered, build systems aren't | critical | eng · Linux / tools |
| [ ] | Using the debugger and IDE well: breakpoints, stepping, watches | Debugging method is covered; the tools aren't | critical | eng · How teams work |
| [ ] | Tickets, estimates and status updates: good bug reports, story points, Jira flow | How work is assigned and tracked everywhere | critical | eng · How teams work |
| [ ] | Writing a design doc / RFC | How changes get proposed and approved past junior level | important | eng · How teams work |
| [ ] | Data privacy and PII: GDPR basics, never log personal data, retention | Compliance requirement; PII in logs is a common junior mistake | critical | web · Web security |
| [ ] | Open-source licences: MIT, Apache 2.0, GPL and what they allow | Legal review blocks dependencies with the wrong licence | important | eng · How teams work |
| [ ] | Safe database changes: zero-downtime migrations, expand–contract | Migrations exist; shipping them without breaking production doesn't | critical | dbms · Databases in applications |
| [ ] | Rollbacks and hotfixes | Deploy strategies exist; "it broke, undo it now" doesn't | critical | eng · CI/CD and deployment |
| [ ] | Backward compatibility and deprecation of APIs and event schemas | Breaking another team's integration is a classic early incident | important | web · APIs |
| [ ] | Monorepo vs multi-repo, CODEOWNERS, branch protection | How large companies organise code and approvals | good | eng · Git |

## 2. By role

### Frontend
| | Topic | Why it matters | Priority | Where |
|---|---|---|---|---|
| [ ] | Client-side routing in single-page apps | Every SPA has it | important | web · Frontend frameworks |
| [ ] | Fetching and caching server data on the client (React Query/SWR; loading, error and empty states) | Most frontend bugs live here | important | web · Frontend frameworks |
| [ ] | Forms and client-side validation | Core of most product UIs | important | web · Browser and frontend fundamentals |
| [ ] | Design systems and component libraries (design tokens, Tailwind, shared UI kits) | How companies keep UIs consistent | important | web · Frontend frameworks |
| [ ] | SEO basics | Required for public-facing sites | good | web · Web performance |
| [ ] | Internationalisation (i18n) and localisation | Any product with users in more than one language or region; backend too | important | web · How web apps are put together |
| [ ] | Using browser DevTools: network, performance and memory panels | Daily frontend debugging tool | important | web · Browser and frontend fundamentals |

### Mobile (*new domain*: entirely missing today)
| | Topic | Priority |
|---|---|---|
| [ ] | Native (Swift/Kotlin) vs cross-platform (React Native, Flutter) | important |
| [ ] | The app lifecycle: foreground, background, killed | important |
| [ ] | Offline-first apps and syncing data | important |
| [ ] | Push notifications | important |
| [ ] | App store releases, review and staged rollouts | important |
| [ ] | Mobile performance and battery use | good |

### Backend
| | Topic | Why it matters | Priority | Where |
|---|---|---|---|---|
| [ ] | Multi-tenancy: separating customers' data in a SaaS app | Core design choice in most B2B products | important | sd · Data at scale |
| [ ] | Distributed transactions: sagas and the outbox pattern | How microservices keep data consistent | important | sd · Asynchronous processing |
| [ ] | Distributed locks | Coordinating work across instances | good | sd · Service architecture |
| [ ] | File uploads: pre-signed URLs to object storage | Standard way to handle user files | important | web · Backend fundamentals |
| [ ] | Sending email and SMS reliably (providers, retries, bounces) | Every product sends notifications | good | web · Backend fundamentals |
| [ ] | API contract testing | Catches breaking changes between services | good | eng · Testing |

### DevOps / SRE / platform
| | Topic | Why it matters | Priority | Where |
|---|---|---|---|---|
| [ ] | Kubernetes in practice: ConfigMaps, Secrets, Ingress, Helm | What platform work actually touches | important | eng · Containers and orchestration |
| [ ] | GitOps (e.g. Argo CD) | Common deployment model for Kubernetes | good | eng · CI/CD and deployment |
| [ ] | Error budgets, built on SLOs | How SRE teams balance reliability and speed | important | sd · Foundations |
| [ ] | Chaos engineering | Testing resilience on purpose | good | sd · Reliability |
| [ ] | Capacity planning in practice | Sizing services before they fall over | good | sd · Foundations |
| [ ] | Secrets managers (Vault, AWS Secrets Manager) | Where secrets actually live in production | important | web · Web security |

### Data engineering / analytics (*new domain*: only OLTP vs OLAP exists today)
| | Topic | Priority |
|---|---|---|
| [ ] | ETL vs ELT pipelines | important |
| [ ] | Data warehouses and data lakes (BigQuery, Snowflake) | important |
| [ ] | Batch vs stream processing | important |
| [ ] | Pipeline orchestration (Airflow) | important |
| [ ] | Data quality checks | good |
| [ ] | Data file formats: Parquet, CSV, JSON lines | good |

### QA / SDET
| | Topic | Why it matters | Priority | Where |
|---|---|---|---|---|
| [ ] | Test plans and test cases | Core QA deliverable | important | eng · Testing |
| [ ] | Writing reproducible bug reports | The skill QA is judged on | important | eng · Testing |
| [ ] | API testing (Postman and automated suites) | Tagged in the tool registry but no concept teaches it | important | eng · Testing |
| [ ] | Test data and test environments | Flaky tests often come from shared data | good | eng · Testing |
| [ ] | Regression suites and release sign-off | How releases get approved | good | eng · Testing |

### ML engineering
| | Topic | Priority | Where |
|---|---|---|---|
| [ ] | MLOps: deploying models, versioning, monitoring drift | important | ai · Building with AI |

### Product engineering (every customer-facing team)
| | Topic | Priority | Where |
|---|---|---|---|
| [ ] | Product analytics and event tracking | important | web or eng |
| [ ] | A/B testing and experiments | important | web or eng |
| [ ] | Working with product managers and designers: PRDs, acceptance criteria | important | eng · How teams work |

## 3. Workplace skills (could be a small tab of its own)

| | Topic | Priority |
|---|---|---|
| [ ] | Asking good questions, and when to ask for help | critical |
| [ ] | 1:1s and taking feedback | important |
| [ ] | Writing clear messages and PR descriptions | important |
| [ ] | Working with legacy code | important |
| [ ] | Performance reviews and growing as an engineer | good |
| [ ] | Incident etiquette: what to do when production breaks | important |

---

## Structural ideas

- [ ] **Role tracks.** The syllabus has a `roles` field, but only `backend` and `frontend` are used. Add `mobile`, `data`, `devops`, `qa` and `ml` so the app can offer a role track ("what a backend joiner needs") while keeping everything browsable.
- [ ] **New domains** for Mobile and Data engineering (above), and possibly a Workplace tab.

## Deliberately left out (for now)

- Language-specific deep dives (Java, Python or JavaScript internals): the app doesn't use code-reading cards.
- Hardware and chip-level material (see CHANGELOG v0.3).
- Exam-only theory (see CHANGELOG v0.4).
