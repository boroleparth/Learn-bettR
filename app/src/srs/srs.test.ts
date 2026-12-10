import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { State } from "ts-fsrs";
import { LearnDB } from "../db/db";
import { FIRST_REVIEW_DELAY_MS, gradeCard, markConceptLearned, masteryOf } from "./srs";

let store: LearnDB;
let n = 0;
beforeEach(() => {
  store = new LearnDB(`test-${++n}`);
});

const NOW = Date.UTC(2026, 11, 10, 9, 0, 0);

describe("markConceptLearned", () => {
  it("records the concept once and queues its recall cards shortly after", async () => {
    expect(await markConceptLearned("cs.a.one", ["cs.a.one#03", "cs.a.one#04"], NOW, store)).toBe(true);
    expect(await markConceptLearned("cs.a.one", ["cs.a.one#03"], NOW + 5, store)).toBe(false);
    const rows = await store.cardState.toArray();
    expect(rows).toHaveLength(2);
    expect(rows[0].due).toBe(NOW + FIRST_REVIEW_DELAY_MS);
    expect(rows[0].state).toBe(State.New);
  });
});

describe("gradeCard", () => {
  it("moves a correct answer later than a wrong one, and logs both", async () => {
    const right = await gradeCard("c#1", true, NOW, store);
    const wrong = await gradeCard("c#2", false, NOW, store);
    expect(right.due).toBeGreaterThan(wrong.due);
    expect(await store.reviewLog.count()).toBe(2);
  });

  it("schedules days ahead after a few correct answers", async () => {
    let t = NOW;
    let row = await gradeCard("c#1", true, t, store);
    for (let i = 0; i < 4; i++) {
      t = row.due;
      row = await gradeCard("c#1", true, t, store);
    }
    expect(row.state).toBe(State.Review);
    expect(row.due - t).toBeGreaterThan(24 * 3600 * 1000);
  });
});

describe("masteryOf", () => {
  it("is new until learned, learning until every recall card is stable, then known", () => {
    const ids = ["a", "b"];
    expect(masteryOf(false, ids, new Map())).toBe("new");
    const states = new Map([
      ["a", { stability: 30, state: State.Review }],
      ["b", { stability: 3, state: State.Review }],
    ]);
    expect(masteryOf(true, ids, states)).toBe("learning");
    states.set("b", { stability: 25, state: State.Review });
    expect(masteryOf(true, ids, states)).toBe("known");
  });
});
