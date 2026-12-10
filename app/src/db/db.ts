import Dexie, { type EntityTable } from "dexie";

// Every row carries updatedAt (or is append-only with a uuid) so step 2b can sync it.

export interface CardStateRow {
  cardId: string;
  due: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review: number | null;
  updatedAt: number;
}

export interface ReviewLogRow {
  id: string;
  cardId: string;
  rating: number;
  reviewedAt: number;
  state: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
}

export interface ConceptStateRow {
  conceptId: string;
  learnedAt: number;
  updatedAt: number;
}

export interface BookmarkRow {
  cardId: string;
  createdAt: number;
  deleted: boolean;
  updatedAt: number;
}

export type FlagReason = "wrong" | "unclear" | "typo" | "other";

export interface FlagRow {
  id: string;
  cardId: string;
  reason: FlagReason;
  createdAt: number;
  deleted: boolean;
  updatedAt: number;
}

export interface HistoryRow {
  id: string;
  cardId: string;
  seenAt: number;
}

export interface SettingRow {
  key: string;
  value: unknown;
  updatedAt: number;
}

export class LearnDB extends Dexie {
  cardState!: EntityTable<CardStateRow, "cardId">;
  reviewLog!: EntityTable<ReviewLogRow, "id">;
  conceptState!: EntityTable<ConceptStateRow, "conceptId">;
  bookmarks!: EntityTable<BookmarkRow, "cardId">;
  flags!: EntityTable<FlagRow, "id">;
  history!: EntityTable<HistoryRow, "id">;
  settings!: EntityTable<SettingRow, "key">;

  constructor(name = "learn-bettr") {
    super(name);
    this.version(1).stores({
      cardState: "cardId, due",
      reviewLog: "id, cardId, reviewedAt",
      conceptState: "conceptId, learnedAt",
      bookmarks: "cardId, createdAt",
      flags: "id, cardId, createdAt",
      history: "id, seenAt",
      settings: "key",
    });
    // step 2b: index updatedAt so sync can find changed rows quickly
    this.version(2).stores({
      cardState: "cardId, due, updatedAt",
      conceptState: "conceptId, learnedAt, updatedAt",
      bookmarks: "cardId, createdAt, updatedAt",
      flags: "id, cardId, createdAt, updatedAt",
      settings: "key, updatedAt",
    });
  }
}

export const db = new LearnDB();

export const uuid = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export const TABLES = ["cardState", "reviewLog", "conceptState", "bookmarks", "flags", "history", "settings"] as const;
export type TableName = (typeof TABLES)[number];
