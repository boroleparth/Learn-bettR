import { describe, expect, it } from "vitest";
import type { Syllabus } from "./types";
import { mapSubjects } from "./mapSubjects";

const node = (kind: "domain" | "topic" | "concept", title: string, parent: string | null) => ({ kind, title, parent, path: [], sort: "" });

describe("mapSubjects", () => {
  it("lists Git as its own subject just before Engineering, and takes it out of Engineering", () => {
    const s = {
      version: "t",
      domains: ["cs", "eng", "sd"],
      nodes: {
        cs: node("domain", "CS", null),
        eng: node("domain", "Engineering", null),
        sd: node("domain", "System design", null),
        "eng.git": node("topic", "Git and version control", "eng"),
        "eng.linux": node("topic", "Linux", "eng"),
      },
      children: { cs: [], eng: ["eng.git", "eng.linux"], sd: [], "eng.git": ["eng.git.branches"] },
      tools: {},
    } as unknown as Syllabus;
    const list = mapSubjects(s);
    expect(list.map((x) => x.id)).toEqual(["cs", "eng.git", "eng", "sd"]);
    expect(list[1]).toMatchObject({ title: "Git and version control", short: "Git", children: ["eng.git.branches"] });
    expect(list[2].children).toEqual(["eng.linux"]);
  });
});
