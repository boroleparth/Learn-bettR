// Checks the real content (../build, from `python3 -m pipeline build --include-drafts`) against the app's expectations.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseBlocks, type Block } from "../ui/markdown";
import { indexContent } from "./load";
import type { Pack, Syllabus } from "./types";

const build = join(__dirname, "..", "..", "..", "build");
const has = existsSync(join(build, "syllabus.json"));

function texts(blocks: Block[]): string[] {
  return blocks.flatMap((b) => (b.type === "p" ? [b.text] : b.items.flatMap((i) => [i.text, ...texts(i.children)])));
}

describe.skipIf(!has)("real content", () => {
  const syllabus = JSON.parse(readFileSync(join(build, "syllabus.json"), "utf8")) as Syllabus;
  const packs: Record<string, Pack> = {};
  for (const f of readdirSync(join(build, "cards"))) Object.assign(packs, JSON.parse(readFileSync(join(build, "cards", f), "utf8")));
  const content = indexContent("test", syllabus, packs);

  it("indexes every pack against the syllabus", () => {
    expect(Object.keys(content.concepts).length).toBe(Object.keys(packs).length);
    for (const c of Object.values(content.concepts)) {
      expect(c.learnIds.length).toBeGreaterThan(0);
      expect(syllabus.nodes[c.domain]?.kind).toBe("domain");
    }
  });

  it("every recall card's teach link points at a learn card of the same pack", () => {
    for (const c of Object.values(content.concepts)) {
      for (const id of c.recallIds) {
        const teach = content.cards[id].teach;
        if (teach) expect(c.learnIds).toContain(teach);
      }
    }
  });

  it("renders every explainer body without stray list markers or unbalanced bold", () => {
    for (const card of Object.values(content.cards)) {
      if (card.type !== "explainer") continue;
      for (const t of texts(parseBlocks(card.body))) {
        expect(t, card.id).not.toMatch(/^\s*(-|\d+\.)\s/);
        expect((t.match(/\*\*/g) ?? []).length % 2, card.id).toBe(0);
      }
    }
  });
});
