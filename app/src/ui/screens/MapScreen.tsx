import { LargeTitle } from "../LargeTitle";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import { masteryOf, type Mastery } from "../../srs/srs";
import type { Content } from "../../content/types";
import { mapSubjects } from "../../content/mapSubjects";
import { useApp } from "../app-context";
import { domainColor } from "../theme";

function conceptsUnder(content: Content, nodeId: string): string[] {
  const node = content.syllabus.nodes[nodeId];
  if (node?.kind === "concept") return [nodeId];
  return (content.syllabus.children[nodeId] ?? []).flatMap((c) => conceptsUnder(content, c));
}

export function MapScreen({ active }: { active: boolean }) {
  const { content, openFocus } = useApp();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const data = useLiveQuery(async () => {
    const [states, learned] = await Promise.all([db.cardState.toArray(), db.conceptState.toArray()]);
    return { states: new Map(states.map((s) => [s.cardId, s])), learned: new Set(learned.map((l) => l.conceptId)) };
  }, []);

  const mastery = useMemo(() => {
    const m = new Map<string, Mastery>();
    if (!data) return m;
    for (const c of Object.values(content.concepts)) m.set(c.id, masteryOf(data.learned.has(c.id), c.recallIds, data.states));
    return m;
  }, [content, data]);

  const counts = (ids: string[]) => {
    let known = 0, learning = 0, ready = 0;
    for (const id of ids) {
      if (!content.concepts[id]) continue;
      ready++;
      const m = mastery.get(id);
      if (m === "known") known++;
      else if (m === "learning") learning++;
    }
    return { known, learning, ready, total: ids.length };
  };

  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));
  const nodes = content.syllabus.nodes;

  const renderNode = (id: string, depth: number) => {
    const node = nodes[id];
    if (node.kind === "concept") {
      const c = content.concepts[id];
      const m = mastery.get(id) ?? "new";
      return (
        <button key={id} className={`map-concept ${c ? "" : "soon"}`} style={{ paddingLeft: 16 + depth * 14 }} disabled={!c} onClick={() => c && openFocus(id)}>
          <span className={`dot ${c ? m : "none"}`} />
          <span className="map-name">{node.title}</span>
          {c?.status === "draft" && <span className="tag">draft</span>}
          {!c && <span className="muted small">soon</span>}
        </button>
      );
    }
    const k = counts(conceptsUnder(content, id));
    return (
      <div key={id}>
        <button className="map-topic" style={{ paddingLeft: 16 + depth * 14 }} onClick={() => toggle(id)}>
          <span className="caret">{open[id] ? "▾" : "▸"}</span>
          <span className="map-name">{node.title}</span>
          <span className="muted small">
            {k.known}/{k.total} known
          </span>
        </button>
        {open[id] && (content.syllabus.children[id] ?? []).map((c) => renderNode(c, depth + 1))}
      </div>
    );
  };

  return (
    <div className={active ? "screen page" : "screen page hidden"}>
      <LargeTitle title="Map" />
      <p className="muted page-sub">
        <span className="dot known" /> known <span className="dot learning" /> learning <span className="dot new" /> new
      </p>
      {mapSubjects(content.syllabus).map(({ id: d, title, children }) => {
        const k = counts(children.flatMap((c) => conceptsUnder(content, c)));
        return (
          <div className="map-domain" key={d} style={{ ["--accent" as string]: domainColor(d) }}>
            <button className="map-domain-head" onClick={() => toggle(d)}>
              <span className="map-domain-title">{title}</span>
              <span className="muted small">
                {k.known} known · {k.learning} learning · {k.ready}/{k.total} written
              </span>
              <span className="bar">
                <span className="bar-known" style={{ width: `${(100 * k.known) / Math.max(1, k.total)}%` }} />
                <span className="bar-learning" style={{ width: `${(100 * k.learning) / Math.max(1, k.total)}%` }} />
              </span>
            </button>
            {open[d] && children.map((t) => renderNode(t, 0))}
          </div>
        );
      })}
    </div>
  );
}
