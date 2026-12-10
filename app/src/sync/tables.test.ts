import { describe, expect, it } from "vitest";
import { rowsToApply, syncTable, toRemote } from "./tables";

const cardState = syncTable("cardState")!;
const reviewLog = syncTable("reviewLog")!;

describe("sync merge", () => {
  it("shapes a local row for the server", () => {
    const r = toRemote({ cardId: "a#01", due: 5, updatedAt: 100 }, cardState);
    expect(r).toEqual({ tbl: "cardState", key: "a#01", data: { cardId: "a#01", due: 5, updatedAt: 100 }, updated_at: 100 });
  });

  it("uses reviewedAt as the timestamp for the append-only review log", () => {
    expect(toRemote({ id: "x", reviewedAt: 42 }, reviewLog).updated_at).toBe(42);
  });

  it("applies newer and missing rows, keeps newer or equal local rows", () => {
    const remote = [
      { tbl: "cardState", key: "new", data: { cardId: "new", updatedAt: 1 }, updated_at: 1 },
      { tbl: "cardState", key: "newer", data: { cardId: "newer", due: 2, updatedAt: 20 }, updated_at: 20 },
      { tbl: "cardState", key: "older", data: { cardId: "older", due: 2, updatedAt: 5 }, updated_at: 5 },
      { tbl: "cardState", key: "tie", data: { cardId: "tie", due: 2, updatedAt: 7 }, updated_at: 7 },
    ];
    const local = new Map<string, Record<string, unknown> | undefined>([
      ["new", undefined],
      ["newer", { cardId: "newer", due: 1, updatedAt: 10 }],
      ["older", { cardId: "older", due: 1, updatedAt: 10 }],
      ["tie", { cardId: "tie", due: 1, updatedAt: 7 }],
    ]);
    expect(rowsToApply(remote, local, cardState).map((r) => r.cardId)).toEqual(["new", "newer"]);
  });
});
