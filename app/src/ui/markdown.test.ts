import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Inline, parseBlocks } from "./markdown";

describe("parseBlocks", () => {
  it("parses paragraphs, bullet lists with wrapped lines, and nested lists", () => {
    const src =
      "- **Short-term** is the context\n  window. It disappears.\n\n- **Long-term** is stored outside.\n\n  - The agent **writes** facts.\n\n  - Later it **reads** them.\n\n\nRisks: memories can be stale.\n";
    const blocks = parseBlocks(src);
    expect(blocks).toHaveLength(2);
    const list = blocks[0];
    if (list.type !== "list") throw new Error("expected list");
    expect(list.items).toHaveLength(2);
    expect(list.items[0].text).toBe("**Short-term** is the context window. It disappears.");
    const nested = list.items[1].children[0];
    expect(nested.type === "list" && nested.items.map((i) => i.text)).toEqual([
      "The agent **writes** facts.",
      "Later it **reads** them.",
    ]);
    expect(blocks[1]).toEqual({ type: "p", text: "Risks: memories can be stale." });
  });

  it("parses numbered lists with continuation lines", () => {
    const blocks = parseBlocks("1. **Describe**: send a list,\n   each with a name.\n\n2. **Request**: the model replies.\n");
    expect(blocks).toHaveLength(1);
    const list = blocks[0];
    expect(list.type === "list" && list.ordered).toBe(true);
    expect(list.type === "list" && list.items[0].text).toBe("**Describe**: send a list, each with a name.");
  });

  it("keeps a plain paragraph as one block", () => {
    expect(parseBlocks("An LLM only produces text.\nYet agents act.\n")).toEqual([
      { type: "p", text: "An LLM only produces text. Yet agents act." },
    ]);
  });
});

describe("Inline", () => {
  it("renders bold, italic and code, leaving maths and code contents alone", () => {
    const html = renderToStaticMarkup(Inline({ text: "**B** and *i* with `*.pem` and 5 * 3" }) as never);
    expect(html).toBe("<strong>B</strong> and <em>i</em> with <code>*.pem</code> and 5 * 3");
  });
});
