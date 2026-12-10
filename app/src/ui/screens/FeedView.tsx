import { useCallback, useEffect, useRef, useState } from "react";
import { db } from "../../db/db";
import { readSettings } from "../../db/settings";
import { mainDomains } from "../../content/load";
import { nextBatch, type FeedItem } from "../../feed/queue";
import { gradeCard, markConceptLearned, startOfToday } from "../../srs/srs";
import { useApp } from "../app-context";
import { CardFrame } from "../CardFrame";
import { CardView, type CardUi } from "../cards/CardView";
import { useSnapIndex } from "../useSnapIndex";

const RENDER_WINDOW = 3;

export function FeedView({ active }: { active: boolean }) {
  const { content, openSheet } = useApp();
  const [items, setItems] = useState<FeedItem[]>([]);
  const [ui, setUi] = useState<Record<string, CardUi>>({});
  const { ref, index, onScroll } = useSnapIndex();
  const building = useRef(false);
  const keySeq = useRef(0);
  const [learnedToday, setLearnedToday] = useState(0);
  const lastSeenKey = useRef("");

  const extend = useCallback(
    async (feed: FeedItem[], currentIndex: number) => {
      if (building.current) return;
      building.current = true;
      try {
        const [stateRows, conceptRows, settings] = await Promise.all([
          db.cardState.toArray(),
          db.conceptState.toArray(),
          readSettings(),
        ]);
        const today = startOfToday();
        conceptRows.sort((a, b) => a.learnedAt - b.learnedAt);
        const todays = conceptRows.filter((r) => r.learnedAt >= today).map((r) => r.conceptId);
        setLearnedToday(todays.length);
        const batch = nextBatch({
          concepts: content.concepts,
          conceptOrder: content.conceptOrder,
          domains: mainDomains(content.syllabus),
          disabledDomains: settings.disabledDomains,
          states: new Map(stateRows.map((r) => [r.cardId, r])),
          learned: new Set(conceptRows.map((r) => r.conceptId)),
          learnedToday: todays,
          lessonDomainHistory: conceptRows.slice(-30).map((r) => content.concepts[r.conceptId]?.domain ?? ""),
          newPerDay: settings.newPerDay,
          feed,
          currentIndex,
          now: Date.now(),
          nextKey: () => `i${++keySeq.current}`,
        });
        if (batch.length) setItems((prev) => [...prev, ...batch]);
      } finally {
        building.current = false;
      }
    },
    [content],
  );

  // Keep a few cards queued ahead of the one on screen.
  useEffect(() => {
    if (index >= items.length - 4) void extend(items, index);
  }, [index, items, extend]);

  // Side effects of reaching a card: history, and finishing a lesson.
  useEffect(() => {
    const item = items[index];
    if (!item || item.kind === "notice" || item.key === lastSeenKey.current) return;
    lastSeenKey.current = item.key;
    void db.history.add({ id: `${Date.now()}-${item.key}`, cardId: item.cardId, seenAt: Date.now() });
    if (item.kind === "lesson" && item.index === item.total - 1) {
      const c = content.concepts[item.conceptId];
      void markConceptLearned(item.conceptId, c.recallIds).then((isNew) => isNew && setLearnedToday((n) => n + 1));
    }
  }, [index, items, content]);

  const patchUi = (key: string, patch: Partial<CardUi>) => setUi((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  return (
    <div className={active ? "screen" : "screen hidden"}>
      <div className="snap" ref={ref} onScroll={onScroll}>
        {items.length === 0 && <div className="slide center muted">Loading your feed…</div>}
        {items.map((item, i) => (
          <section className="slide" key={item.key}>
            {Math.abs(i - index) <= RENDER_WINDOW &&
              (item.kind === "notice" ? (
                <Notice kind={item.notice} learnedToday={learnedToday} />
              ) : (
                <CardFrame
                  cardId={item.cardId}
                  label={item.kind === "lesson" ? `Lesson ${item.index + 1} of ${item.total}` : item.early ? "Extra review" : "Review"}
                  progress={item.kind === "lesson" ? { index: item.index, total: item.total } : undefined}
                >
                  <CardView
                    card={content.cards[item.cardId]}
                    ui={ui[item.key] ?? {}}
                    setUi={(p) => patchUi(item.key, p)}
                    onGrade={item.kind === "review" ? (ok) => void gradeCard(item.cardId, ok) : undefined}
                    onRelearn={openSheet}
                  />
                </CardFrame>
              ))}
          </section>
        ))}
      </div>
    </div>
  );
}

function Notice({ kind, learnedToday }: { kind: "goal-done" | "all-done"; learnedToday: number }) {
  return (
    <div className="notice">
      {kind === "goal-done" ? (
        <>
          <div className="notice-big">✓</div>
          <h2>Today's goal is done</h2>
          <p>
            {learnedToday} new concept{learnedToday === 1 ? "" : "s"} learned today. Keep scrolling for extra reviews and more
            lessons, or come back tomorrow.
          </p>
        </>
      ) : (
        <>
          <div className="notice-big">☀︎</div>
          <h2>You're all caught up</h2>
          <p>Nothing is due and every available concept is learned. New packs arrive as they're written.</p>
        </>
      )}
    </div>
  );
}
