import type { Card, ConceptInfo, Content, Manifest, Pack, Syllabus } from "./types";

const base = import.meta.env?.BASE_URL ?? "/";

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${base}content/${path}`);
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  return res.json() as Promise<T>;
}

export async function loadContent(): Promise<Content> {
  const manifest = await getJson<Manifest>("manifest.json");
  const [syllabus, ...domainPacks] = await Promise.all([
    getJson<Syllabus>("syllabus.json"),
    ...manifest.domains.map((d) => getJson<Record<string, Pack>>(`cards/${d}.json`)),
  ]);
  return indexContent(manifest.version, syllabus, Object.assign({}, ...domainPacks));
}

export function indexContent(version: string, syllabus: Syllabus, packs: Record<string, Pack>): Content {
  const cards: Record<string, Card> = {};
  const cardConcept: Record<string, string> = {};
  const concepts: Record<string, ConceptInfo> = {};

  for (const pack of Object.values(packs)) {
    const node = syllabus.nodes[pack.concept];
    if (!node) continue;
    const learnIds: string[] = [];
    const recallIds: string[] = [];
    for (const card of pack.cards) {
      cards[card.id] = card;
      cardConcept[card.id] = pack.concept;
      (card.phase === "learn" ? learnIds : recallIds).push(card.id);
    }
    concepts[pack.concept] = {
      id: pack.concept,
      domain: node.path[0] ?? pack.concept.split(".")[0],
      topic: node.path[1] ?? node.parent ?? "",
      title: node.title,
      tier: node.tier ?? "good",
      stage: node.stage ?? 1,
      sort: node.sort,
      prereqs: node.prereqs ?? [],
      status: pack.status,
      learnIds,
      recallIds,
    };
  }
  const conceptOrder = Object.values(concepts)
    .sort((a, b) => a.sort.localeCompare(b.sort))
    .map((c) => c.id);
  return { version, syllabus, packs, cards, cardConcept, concepts, conceptOrder };
}

/** Domains that belong in the main feed (not the Interview / Aptitude tabs). */
export function mainDomains(syllabus: Syllabus): string[] {
  return syllabus.domains.filter((d) => syllabus.nodes[d]?.feed !== "tab");
}
