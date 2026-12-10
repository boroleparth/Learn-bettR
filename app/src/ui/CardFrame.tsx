import type { ReactNode } from "react";
import { useApp } from "./app-context";
import { domainColor } from "./theme";
import { ExpandIcon, FlagIcon, StarIcon } from "./icons";

interface Props {
  cardId: string;
  label: string;
  progress?: { index: number; total: number };
  /** hide the "open in Focus mode" action (already in Focus mode) */
  inFocus?: boolean;
  children: ReactNode;
}

/** The chrome around every card: breadcrumb, progress, side actions. */
export function CardFrame({ cardId, label, progress, inFocus, children }: Props) {
  const { content, bookmarks, toggleBookmark, openFocus, openFlag } = useApp();
  const conceptId = content.cardConcept[cardId];
  const concept = content.concepts[conceptId];
  const nodes = content.syllabus.nodes;
  const color = domainColor(concept.domain);
  const marked = bookmarks.has(cardId);
  const recall = content.cards[cardId]?.phase === "recall";

  return (
    <article className={recall ? "frame recall" : "frame"} style={{ ["--accent" as string]: color }}>
      {/* The spine: the domain's colour down the left edge; in a lesson it fills as you go. */}
      <div className="spine" aria-hidden>
        {progress ? (
          Array.from({ length: progress.total }, (_, i) => <span key={i} className={i <= progress.index ? "spine-seg on" : "spine-seg"} />)
        ) : (
          <span className="spine-seg on" />
        )}
      </div>
      <header className="frame-head">
        <button className="crumb" onClick={() => !inFocus && openFocus(conceptId, cardId)} disabled={inFocus}>
          <span className="crumb-path">
            {nodes[concept.domain]?.title} / {nodes[concept.topic]?.title}
          </span>
          <span className="crumb-title">{concept.title}</span>
        </button>
        <div className="frame-meta">
          <span className="label">{label}</span>
          {concept.status === "draft" && <span className="tag">draft</span>}
        </div>
      </header>
      <div className="frame-main">{children}</div>
      <aside className="side-actions">
        <button aria-label={marked ? "Remove bookmark" : "Bookmark"} className={marked ? "on" : ""} onClick={() => toggleBookmark(cardId)}>
          <StarIcon filled={marked} />
        </button>
        <button aria-label="Flag a problem" onClick={() => openFlag(cardId)}>
          <FlagIcon />
        </button>
        {!inFocus && (
          <button aria-label="Open the whole concept" onClick={() => openFocus(conceptId, cardId)}>
            <ExpandIcon />
          </button>
        )}
      </aside>
    </article>
  );
}
