import type { Syllabus } from "./types";

/** Topics shown as subjects of their own on the Map (owner, 2026-12-11). Display only: ids, packs and progress don't move. */
export const PROMOTED_TOPICS = ["eng.git"];

/** Short names for the Map's tiles, where the full title is too long for a square. */
const SHORT: Record<string, string> = {
  oop: "OOP",
  dsa: "DSA",
  eng: "Eng Tools",
  "eng.git": "Git",
};

export interface MapSubject {
  /** a domain id, or a promoted topic id */
  id: string;
  title: string;
  /** a short name that fits a Map tile */
  short: string;
  /** top-level nodes listed under it */
  children: string[];
}

/** The Map's top-level list: every domain in syllabus order, each promoted topic just before its domain. */
export function mapSubjects(s: Syllabus): MapSubject[] {
  const out: MapSubject[] = [];
  for (const d of s.domains) {
    const promoted = PROMOTED_TOPICS.filter((t) => s.nodes[t]?.parent === d);
    for (const t of promoted) out.push({ id: t, title: s.nodes[t].title, short: SHORT[t] ?? s.nodes[t].title, children: s.children[t] ?? [] });
    out.push({ id: d, title: s.nodes[d].title, short: SHORT[d] ?? s.nodes[d].title, children: (s.children[d] ?? []).filter((c) => !promoted.includes(c)) });
  }
  return out;
}
