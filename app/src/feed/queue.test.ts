import { describe, expect, it } from "vitest";
import type { ConceptInfo } from "../content/types";
import { nextBatch, pickNewConcept, type CardStateLite, type FeedItem, type QueueInput } from "./queue";

function concept(id: string, opts: Partial<ConceptInfo> = {}): ConceptInfo {
  return {
    id,
    domain: id.split(".")[0],
    topic: id.split(".").slice(0, 2).join("."),
    title: id,
    tier: "core",
    stage: 1,
    sort: opts.sort ?? id,
    prereqs: [],
    status: "draft",
    learnIds: [`${id}#01`, `${id}#02`],
    recallIds: [`${id}#03`, `${id}#04`],
    ...opts,
  };
}

const NOW = 1_800_000_000_000;

function makeInput(concepts: ConceptInfo[], over: Partial<QueueInput> = {}): QueueInput {
  let k = 0;
  const map = Object.fromEntries(concepts.map((c) => [c.id, c]));
  return {
    concepts: map,
    conceptOrder: concepts.map((c) => c.id),
    domains: [...new Set(concepts.map((c) => c.domain))],
    disabledDomains: [],
    states: new Map(),
    learned: new Set(),
    learnedToday: [],
    lessonDomainHistory: [],
    newPerDay: 15,
    feed: [],
    currentIndex: 0,
    now: NOW,
    nextKey: () => `k${++k}`,
    ...over,
  };
}

const due = (offsetMs: number, state = 2): CardStateLite => ({ due: NOW + offsetMs, state });

describe("nextBatch", () => {
  it("starts a fresh user with a full lesson of the first concept", () => {
    const batch = nextBatch(makeInput([concept("cs.a.one"), concept("cs.a.two")]));
    expect(batch.map((i) => i.kind)).toEqual(["lesson", "lesson"]);
    expect(batch[0]).toMatchObject({ cardId: "cs.a.one#01", index: 0, total: 2 });
  });

  it("puts due reviews before a new lesson", () => {
    const a = concept("cs.a.one");
    const states = new Map([["cs.a.one#03", due(-1000)]]);
    const batch = nextBatch(makeInput([a, concept("cs.a.two")], { learned: new Set([a.id]), states }));
    expect(batch[0]).toMatchObject({ kind: "review", cardId: "cs.a.one#03" });
    expect(batch.slice(1).every((i) => i.kind === "lesson")).toBe(true);
  });

  it("never puts two cards of the same concept back to back when it can avoid it", () => {
    const a = concept("cs.a.one");
    const b = concept("oop.b.two");
    const states = new Map<string, CardStateLite>([
      ["cs.a.one#03", due(-4000)],
      ["cs.a.one#04", due(-3000)],
      ["oop.b.two#03", due(-2000)],
      ["oop.b.two#04", due(-1000)],
    ]);
    const batch = nextBatch(makeInput([a, b], { learned: new Set([a.id, b.id]), states, newPerDay: 0 }));
    const reviews = batch.filter((i): i is Extract<FeedItem, { kind: "review" }> => i.kind === "review");
    expect(reviews).toHaveLength(4);
    for (let i = 1; i < reviews.length; i++) expect(reviews[i].conceptId).not.toBe(reviews[i - 1].conceptId);
  });

  it("does not queue a card that was just shown", () => {
    const a = concept("cs.a.one");
    const states = new Map([["cs.a.one#03", due(-1000)]]);
    const feed: FeedItem[] = [{ key: "x", kind: "review", cardId: "cs.a.one#03", conceptId: a.id, domain: "cs", early: false }];
    const batch = nextBatch(makeInput([a], { learned: new Set([a.id]), states, feed, newPerDay: 0 }));
    expect(batch.some((i) => i.kind === "review" && i.cardId === "cs.a.one#03")).toBe(false);
  });

  it("respects the daily new-concept limit, then shows the goal notice", () => {
    const a = concept("cs.a.one");
    const batch = nextBatch(
      makeInput([a, concept("cs.a.two")], { learned: new Set([a.id]), learnedToday: [a.id], newPerDay: 1 }),
    );
    expect(batch[0]).toMatchObject({ kind: "notice", notice: "goal-done" });
  });

  it("after the goal, offers early reviews before more lessons", () => {
    const a = concept("cs.a.one");
    const states = new Map([["cs.a.one#03", due(86_400_000)]]);
    const batch = nextBatch(
      makeInput([a, concept("cs.a.two")], { learned: new Set([a.id]), learnedToday: [a.id], newPerDay: 1, states }),
    );
    expect(batch.map((i) => i.kind)).toEqual(["notice", "review"]);
    expect(batch[1]).toMatchObject({ early: true });
  });

  it("keeps teaching beyond the goal when nothing else is left", () => {
    const a = concept("cs.a.one");
    const feed: FeedItem[] = [{ key: "n", kind: "notice", notice: "goal-done" }];
    const batch = nextBatch(
      makeInput([a, concept("cs.a.two")], { learned: new Set([a.id]), learnedToday: [a.id], newPerDay: 1, feed }),
    );
    expect(batch.every((i) => i.kind === "lesson")).toBe(true);
    expect(batch[0]).toMatchObject({ conceptId: "cs.a.two" });
  });

  it("says all done once, when everything is learned and nothing is due", () => {
    const a = concept("cs.a.one");
    const input = makeInput([a], { learned: new Set([a.id]), newPerDay: 0 });
    const first = nextBatch(input);
    expect(first.at(-1)).toMatchObject({ kind: "notice", notice: "all-done" });
    expect(nextBatch({ ...input, feed: first })).toEqual([]);
  });

  it("skips disabled domains", () => {
    const batch = nextBatch(makeInput([concept("cs.a.one"), concept("oop.b.two")], { disabledDomains: ["cs"] }));
    expect(batch[0]).toMatchObject({ conceptId: "oop.b.two" });
  });

  it("does not start a lesson that is already pending in the feed", () => {
    const a = concept("cs.a.one");
    const feed: FeedItem[] = [{ key: "l", kind: "lesson", cardId: "cs.a.one#01", conceptId: a.id, domain: "cs", index: 0, total: 2 }];
    const batch = nextBatch(makeInput([a, concept("cs.a.two")], { feed }));
    expect(batch[0]).toMatchObject({ conceptId: "cs.a.two" });
  });
});

describe("pickNewConcept", () => {
  const all = [
    concept("cs.a.one", { sort: "01.01" }),
    concept("cs.a.two", { sort: "01.02", tier: "good" }),
    concept("cs.a.three", { sort: "01.03", prereqs: ["cs.a.one"] }),
    concept("oop.b.one", { sort: "02.01" }),
  ];
  const base = makeInput(all);

  it("rotates to the domain whose last lesson is oldest", () => {
    const c = pickNewConcept(base, new Set(["cs", "oop"]), new Set(), ["oop", "cs"]);
    expect(c?.domain).toBe("oop");
  });

  it("prefers concepts whose prerequisites are learned, then core tier, then curriculum order", () => {
    const learnedNone = pickNewConcept({ ...base, learned: new Set(["oop.b.one"]) }, new Set(["cs"]), new Set(), []);
    expect(learnedNone?.id).toBe("cs.a.one");
    const afterOne = pickNewConcept({ ...base, learned: new Set(["cs.a.one"]) }, new Set(["cs"]), new Set(), []);
    // three (core, prereq met) beats two (good tier)
    expect(afterOne?.id).toBe("cs.a.three");
  });

  it("ignores prerequisites from other domains and teaches earlier stages first", () => {
    const set = [
      concept("oop.b.basics", { sort: "02.01", prereqs: ["cs.a.one"] }),
      concept("oop.b.later", { sort: "02.02", stage: 2 }),
      concept("cs.a.one", { sort: "01.01" }),
    ];
    const c = pickNewConcept(makeInput(set), new Set(["oop"]), new Set(), []);
    expect(c?.id).toBe("oop.b.basics");
  });
});
