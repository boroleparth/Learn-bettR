// Mirrors the pipeline's build output (build/syllabus.json, build/cards/<domain>.json).

export type Phase = "learn" | "recall";

interface CardBase {
  id: string;
  phase: Phase;
  slot: string;
  tools?: string[];
  see?: string[];
  teach?: string;
}

export interface ExplainerCard extends CardBase {
  type: "explainer";
  title: string;
  body: string;
}
export interface StepsCard extends CardBase {
  type: "steps";
  title: string;
  intro?: string;
  steps: { text: string; state?: string }[];
  takeaway?: string;
}
export interface CompareCard extends CardBase {
  type: "compare";
  front: string;
  columns: string[];
  rows: string[][];
  takeaway?: string;
}
export interface FlashCard extends CardBase {
  type: "flashcard";
  front: string;
  back: string;
  deeper?: string;
}
export interface McqCard extends CardBase {
  type: "mcq";
  question: string;
  options: string[];
  answer: number;
  explain?: string;
}
export interface TrueFalseCard extends CardBase {
  type: "truefalse";
  statement: string;
  answer: boolean;
  explain?: string;
}

export type Card = ExplainerCard | StepsCard | CompareCard | FlashCard | McqCard | TrueFalseCard;

export type PackStatus = "draft" | "reviewed" | "live";

export interface Pack {
  concept: string;
  version: number;
  status: PackStatus;
  sources?: string[];
  retired?: string[];
  cards: Card[];
}

export type Tier = "core" | "important" | "good";

export interface SyllabusNode {
  kind: "domain" | "topic" | "subtopic" | "concept";
  title: string;
  parent: string | null;
  path: string[];
  sort: string;
  stage?: number;
  tier?: Tier;
  depth?: "brief" | "full";
  feed?: "main" | "tab";
  summary?: string;
  tools?: string[];
  aliases?: string[];
  prereqs?: string[];
  unlocks?: string[];
  cards?: number;
}

export interface Syllabus {
  version: string;
  domains: string[];
  nodes: Record<string, SyllabusNode>;
  children: Record<string, string[]>;
  tools: Record<string, { name: string; category: string }>;
}

export interface Manifest {
  version: string;
  builtAt: string;
  liveOnly: boolean;
  domains: string[];
}

/** Everything the app needs about one concept, precomputed at load time. */
export interface ConceptInfo {
  id: string;
  domain: string;
  topic: string;
  title: string;
  tier: Tier;
  stage: number;
  sort: string;
  prereqs: string[];
  status: PackStatus;
  learnIds: string[];
  recallIds: string[];
}

export interface Content {
  version: string;
  syllabus: Syllabus;
  packs: Record<string, Pack>;
  cards: Record<string, Card>;
  /** card id -> concept id */
  cardConcept: Record<string, string>;
  /** concepts that have a pack, in curriculum order */
  concepts: Record<string, ConceptInfo>;
  conceptOrder: string[];
}
