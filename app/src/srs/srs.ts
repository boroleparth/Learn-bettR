import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card as FsrsCard } from "ts-fsrs";
import { db, uuid, type CardStateRow, type LearnDB } from "../db/db";

export const scheduler = fsrs(generatorParameters({ request_retention: 0.9, enable_fuzz: true }));

/** Recall cards of a just-learned concept first come back after this long. */
export const FIRST_REVIEW_DELAY_MS = 3 * 60 * 1000;
export const KNOWN_STABILITY_DAYS = 21;

export function toFsrs(row: CardStateRow): FsrsCard {
  return {
    due: new Date(row.due),
    stability: row.stability,
    difficulty: row.difficulty,
    elapsed_days: row.elapsed_days,
    scheduled_days: row.scheduled_days,
    learning_steps: row.learning_steps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state as State,
    last_review: row.last_review == null ? undefined : new Date(row.last_review),
  };
}

export function fromFsrs(cardId: string, c: FsrsCard, now: number): CardStateRow {
  return {
    cardId,
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? c.last_review.getTime() : null,
    updatedAt: now,
  };
}

/** Grades one recall card: correct / "Knew it" -> Good, wrong / "Didn't know" -> Again. */
export async function gradeCard(cardId: string, correct: boolean, now = Date.now(), store: LearnDB = db): Promise<CardStateRow> {
  return store.transaction("rw", store.cardState, store.reviewLog, async () => {
    const row = await store.cardState.get(cardId);
    const card = row ? toFsrs(row) : createEmptyCard(new Date(now));
    const { card: next, log } = scheduler.next(card, new Date(now), correct ? Rating.Good : Rating.Again);
    const nextRow = fromFsrs(cardId, next, now);
    await store.cardState.put(nextRow);
    await store.reviewLog.add({
      id: uuid(),
      cardId,
      rating: log.rating,
      reviewedAt: now,
      state: log.state,
      stability: next.stability,
      difficulty: next.difficulty,
      scheduled_days: next.scheduled_days,
    });
    return nextRow;
  });
}

/** Marks a concept learned (end of its lesson) and queues its recall cards. Idempotent. */
export async function markConceptLearned(conceptId: string, recallIds: string[], now = Date.now(), store: LearnDB = db): Promise<boolean> {
  return store.transaction("rw", store.conceptState, store.cardState, async () => {
    if (await store.conceptState.get(conceptId)) return false;
    await store.conceptState.put({ conceptId, learnedAt: now, updatedAt: now });
    for (const id of recallIds) {
      if (await store.cardState.get(id)) continue;
      const empty = createEmptyCard(new Date(now + FIRST_REVIEW_DELAY_MS));
      await store.cardState.put(fromFsrs(id, empty, now));
    }
    return true;
  });
}

export type Mastery = "new" | "learning" | "known";

export function masteryOf(
  learned: boolean,
  recallIds: string[],
  states: Map<string, Pick<CardStateRow, "stability" | "state">>,
): Mastery {
  if (!learned) return "new";
  if (recallIds.length === 0) return "known";
  const allKnown = recallIds.every((id) => {
    const s = states.get(id);
    return s !== undefined && s.state === State.Review && s.stability >= KNOWN_STABILITY_DAYS;
  });
  return allKnown ? "known" : "learning";
}

export function startOfToday(now = Date.now()): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
