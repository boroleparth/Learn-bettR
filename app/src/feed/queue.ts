// The feed's queue builder: pure functions, no storage or UI (see APP-DESIGN.md §5).
import type { ConceptInfo, Tier } from "../content/types";

export type FeedItem =
  | { key: string; kind: "lesson"; cardId: string; conceptId: string; domain: string; index: number; total: number }
  | { key: string; kind: "review"; cardId: string; conceptId: string; domain: string; early: boolean }
  | { key: string; kind: "notice"; notice: "goal-done" | "all-done" };

export interface CardStateLite {
  due: number;
  state: number; // ts-fsrs State: 0 new, 1 learning, 2 review, 3 relearning
}

export interface QueueInput {
  concepts: Record<string, ConceptInfo>;
  /** concept ids with packs, in curriculum order */
  conceptOrder: string[];
  /** main-feed domains in syllabus order */
  domains: string[];
  disabledDomains: string[];
  states: Map<string, CardStateLite>;
  learned: Set<string>;
  /** concept ids learned today, oldest first */
  learnedToday: string[];
  /** domains of past lessons, oldest first (for rotation) */
  lessonDomainHistory: string[];
  newPerDay: number;
  /** the feed so far, and the index of the card on screen */
  feed: FeedItem[];
  currentIndex: number;
  now: number;
  /** a key generator, so items get unique keys */
  nextKey: () => string;
}

export const REVIEWS_PER_LESSON = 6;
export const RECENT_WINDOW = 20;
const EARLY_REVIEW_BATCH = 4;
const TIER_RANK: Record<Tier, number> = { core: 0, important: 1, good: 2 };

type CardItem = Exclude<FeedItem, { kind: "notice" }>;
const isCardItem = (i: FeedItem): i is CardItem => i.kind !== "notice";

/** Builds the next stretch of the feed: due reviews, then a new lesson, or fallbacks. */
export function nextBatch(input: QueueInput): FeedItem[] {
  const { concepts, states, learned, now, feed } = input;
  const enabled = new Set(input.domains.filter((d) => !input.disabledDomains.includes(d)));

  // Cards on screen recently or still ahead in the feed are not queued again.
  const recent = new Set<string>();
  for (const item of feed.slice(Math.max(0, input.currentIndex - RECENT_WINDOW))) {
    if (isCardItem(item)) recent.add(item.cardId);
  }
  // Lessons already in the feed but not finished yet.
  const pendingLessons = new Set<string>();
  for (const item of feed) {
    if (item.kind === "lesson" && !learned.has(item.conceptId)) pendingLessons.add(item.conceptId);
  }

  const reviewable = (cardId: string, conceptId: string) => {
    const c = concepts[conceptId];
    return c !== undefined && enabled.has(c.domain) && learned.has(conceptId) && !recent.has(cardId);
  };

  const due: { cardId: string; conceptId: string; due: number }[] = [];
  const notDue: { cardId: string; conceptId: string; due: number }[] = [];
  for (const conceptId of learned) {
    const c = concepts[conceptId];
    if (!c) continue;
    for (const cardId of c.recallIds) {
      const s = states.get(cardId);
      if (!s || !reviewable(cardId, conceptId)) continue;
      (s.due <= now ? due : notDue).push({ cardId, conceptId, due: s.due });
    }
  }
  due.sort((a, b) => a.due - b.due);

  const batch: FeedItem[] = [];
  let last: CardItem | undefined = [...feed].reverse().find(isCardItem);
  const pushReview = (r: { cardId: string; conceptId: string }, early: boolean) => {
    const item: CardItem = {
      key: input.nextKey(),
      kind: "review",
      cardId: r.cardId,
      conceptId: r.conceptId,
      domain: concepts[r.conceptId].domain,
      early,
    };
    batch.push(item);
    last = item;
  };

  for (const r of interleave(due, REVIEWS_PER_LESSON, () => last, concepts)) pushReview(r, false);

  const newBudget = input.newPerDay - input.learnedToday.length - pendingLessons.size;
  const lessonHistory = [...input.lessonDomainHistory, ...feed.filter((i) => i.kind === "lesson").map((i) => (i as CardItem).domain)];
  const pickNew = () => pickNewConcept(input, enabled, pendingLessons, lessonHistory);

  if (newBudget > 0) {
    const next = pickNew();
    if (next) batch.push(...lessonItems(next, input.nextKey));
  }
  if (batch.length > 0) return batch;

  // Nothing due and today's new-concept goal is met (or no concepts left).
  const lastItem = feed[feed.length - 1];
  const goalShown = feed.some((i) => i.kind === "notice" && i.notice === "goal-done");
  const out: FeedItem[] = [];
  if (!goalShown && newBudget <= 0) out.push({ key: input.nextKey(), kind: "notice", notice: "goal-done" });

  // Fallback 1: early reviews of the cards due soonest (the most at risk of being forgotten).
  const early = notDue.filter((r) => states.get(r.cardId)?.state === 2).sort((a, b) => a.due - b.due);
  for (const r of interleave(early, EARLY_REVIEW_BATCH, () => last, concepts)) {
    pushReview(r, true);
    out.push(batch[batch.length - 1]);
  }
  if (out.some(isCardItem)) return out;

  // Fallback 2: keep learning beyond the daily goal.
  const next = pickNew();
  if (next) return [...out, ...lessonItems(next, input.nextKey)];

  // Fallback 3: nothing left at all.
  if (lastItem?.kind === "notice" && lastItem.notice === "all-done") return out;
  return [...out, { key: input.nextKey(), kind: "notice", notice: "all-done" }];
}

/** Takes up to n cards, avoiding the same concept (and, where possible, domain) back to back. */
function interleave<T extends { cardId: string; conceptId: string }>(
  pool: T[],
  n: number,
  getLast: () => CardItem | undefined,
  concepts: Record<string, ConceptInfo>,
): T[] {
  const left = [...pool];
  const picked: T[] = [];
  let prev = getLast();
  let prevConcept = prev?.conceptId;
  let prevDomain = prev?.domain;
  while (picked.length < n && left.length > 0) {
    let i = left.findIndex((r) => r.conceptId !== prevConcept && concepts[r.conceptId].domain !== prevDomain);
    if (i < 0) i = left.findIndex((r) => r.conceptId !== prevConcept);
    if (i < 0) {
      if (picked.length > 0) break; // only same-concept cards left: save them for later
      i = 0;
    }
    const [r] = left.splice(i, 1);
    picked.push(r);
    prevConcept = r.conceptId;
    prevDomain = concepts[r.conceptId].domain;
  }
  return picked;
}

/**
 * Domain rotation, then within the domain: stage -> soft prerequisites -> tier -> curriculum order.
 * Only same-domain prerequisites count: the feed interleaves domains, so a prerequisite
 * in another domain never holds a lesson back.
 */
export function pickNewConcept(
  input: Pick<QueueInput, "concepts" | "conceptOrder" | "domains" | "learned">,
  enabled: Set<string>,
  pending: Set<string>,
  lessonHistory: string[],
): ConceptInfo | undefined {
  const { concepts, learned } = input;
  const byDomain = new Map<string, ConceptInfo[]>();
  for (const id of input.conceptOrder) {
    const c = concepts[id];
    if (!enabled.has(c.domain) || learned.has(id) || pending.has(id) || c.learnIds.length === 0) continue;
    if (!byDomain.has(c.domain)) byDomain.set(c.domain, []);
    byDomain.get(c.domain)!.push(c);
  }
  const candidates = input.domains.filter((d) => byDomain.has(d));
  if (candidates.length === 0) return undefined;

  // The domain whose last lesson is longest ago (never = longest); ties keep syllabus order.
  const lastSeen = (d: string) => lessonHistory.lastIndexOf(d);
  const domain = candidates.reduce((best, d) => (lastSeen(d) < lastSeen(best) ? d : best));

  const prereqsMet = (c: ConceptInfo) =>
    c.prereqs.every((p) => learned.has(p) || !concepts[p] || concepts[p].domain !== c.domain);
  return byDomain
    .get(domain)!
    .slice()
    .sort(
      (a, b) =>
        a.stage - b.stage ||
        Number(prereqsMet(b)) - Number(prereqsMet(a)) ||
        TIER_RANK[a.tier] - TIER_RANK[b.tier] ||
        a.sort.localeCompare(b.sort),
    )[0];
}

function lessonItems(c: ConceptInfo, nextKey: () => string): FeedItem[] {
  return c.learnIds.map((cardId, index) => ({
    key: nextKey(),
    kind: "lesson" as const,
    cardId,
    conceptId: c.id,
    domain: c.domain,
    index,
    total: c.learnIds.length,
  }));
}
