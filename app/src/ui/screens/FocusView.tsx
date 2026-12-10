import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import { markConceptLearned } from "../../srs/srs";
import { useApp } from "../app-context";
import { CardFrame } from "../CardFrame";
import { CardView, type CardUi } from "../cards/CardView";
import { useSnapIndex } from "../useSnapIndex";

/** One concept's whole pack in order, with no interleaving. Answers here are practice: not graded. */
export function FocusView({ conceptId, startCardId, onClose }: { conceptId: string; startCardId?: string; onClose: () => void }) {
  const { content, openSheet } = useApp();
  const concept = content.concepts[conceptId];
  const pack = content.packs[conceptId];
  const cards = pack.cards;
  const start = Math.max(0, startCardId ? cards.findIndex((c) => c.id === startCardId) : 0);
  const { ref, index, onScroll, scrollTo } = useSnapIndex(start);
  const [ui, setUi] = useState<Record<string, CardUi>>({});
  const learned = useLiveQuery(() => db.conceptState.get(conceptId), [conceptId]);

  useEffect(() => {
    if (start > 0) requestAnimationFrame(() => scrollTo(start, false));
  }, [start, scrollTo]);

  // Reading to the end of the lesson here counts as learning the concept.
  const lastLearn = concept.learnIds.length - 1;
  useEffect(() => {
    if (index === lastLearn) void markConceptLearned(conceptId, concept.recallIds);
  }, [index, lastLearn, conceptId, concept]);

  return (
    <div className="overlay focus">
      <div className="focus-bar">
        <button className="chip" onClick={onClose}>
          ‹ Back
        </button>
        <span className="focus-title">
          Focus · {index + 1}/{cards.length}
        </span>
        <span className="muted small">{learned ? "learned" : "new"}</span>
      </div>
      <div className="snap" ref={ref} onScroll={onScroll}>
        {cards.map((card, i) => (
          <section className="slide" key={card.id}>
            {Math.abs(i - index) <= 2 && (
              <CardFrame
                cardId={card.id}
                inFocus
                label={card.phase === "learn" ? `Learn ${i + 1}/${concept.learnIds.length}` : "Practice · not graded"}
                progress={card.phase === "learn" ? { index: i, total: concept.learnIds.length } : undefined}
              >
                <CardView
                  card={card}
                  ui={ui[card.id] ?? {}}
                  setUi={(p) => setUi((prev) => ({ ...prev, [card.id]: { ...prev[card.id], ...p } }))}
                  onRelearn={(id) => {
                    const j = cards.findIndex((c) => c.id === id);
                    if (j >= 0) scrollTo(j);
                    else openSheet(id);
                  }}
                />
              </CardFrame>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
