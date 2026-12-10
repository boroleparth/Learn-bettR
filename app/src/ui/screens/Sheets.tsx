import { useState } from "react";
import { db, uuid, type FlagReason } from "../../db/db";
import { useApp } from "../app-context";
import { CardView, type CardUi } from "../cards/CardView";
import { domainColor } from "../theme";

/** "Re-learn this": the linked learn card, shown over the feed. */
export function RelearnSheet({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const { content, openFocus } = useApp();
  const [ui, setUi] = useState<CardUi>({});
  const card = content.cards[cardId];
  const conceptId = content.cardConcept[cardId];
  if (!card) return null;
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="sheet" style={{ ["--accent" as string]: domainColor(content.concepts[conceptId].domain) }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-bar">
          <span className="label">Re-learn · {content.concepts[conceptId].title}</span>
          <button className="chip" onClick={onClose}>
            Done
          </button>
        </div>
        <div className="sheet-body">
          <CardView card={card} ui={ui} setUi={(p) => setUi((u) => ({ ...u, ...p }))} />
        </div>
        <button
          className="link center-block"
          onClick={() => {
            onClose();
            openFocus(conceptId, cardId);
          }}
        >
          Open the whole lesson
        </button>
      </div>
    </div>
  );
}

const REASONS: { id: FlagReason; label: string }[] = [
  { id: "wrong", label: "Something is wrong" },
  { id: "unclear", label: "It's unclear or confusing" },
  { id: "typo", label: "Typo or formatting" },
  { id: "other", label: "Something else" },
];

export function FlagSheet({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const { toast } = useApp();
  const flag = async (reason: FlagReason) => {
    const now = Date.now();
    await db.flags.add({ id: uuid(), cardId, reason, createdAt: now, deleted: false, updatedAt: now });
    onClose();
    toast("Flagged for review. Thanks!");
  };
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-bar">
          <span className="label">Flag this card · {cardId.split("#")[1]}</span>
          <button className="chip" onClick={onClose}>
            Cancel
          </button>
        </div>
        <div className="sheet-body list">
          {REASONS.map((r) => (
            <button key={r.id} className="option" onClick={() => void flag(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
