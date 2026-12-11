import { LargeTitle } from "../LargeTitle";
import { useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import { masteryOf, type Mastery } from "../../srs/srs";
import type { Content } from "../../content/types";
import { mapSubjects } from "../../content/mapSubjects";
import { useApp } from "../app-context";
import { domainColor } from "../theme";
import { SubjectIcon } from "../subjectIcons";

function conceptsUnder(content: Content, nodeId: string): string[] {
  const node = content.syllabus.nodes[nodeId];
  if (node?.kind === "concept") return [nodeId];
  return (content.syllabus.children[nodeId] ?? []).flatMap((c) => conceptsUnder(content, c));
}

export function MapScreen({ active }: { active: boolean }) {
  const { content, openFocus } = useApp();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  /** the subject whose page is open; null shows the grid of subject tiles */
  const [subject, setSubject] = useState<string | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const go = (id: string | null) => {
    setSubject(id);
    pageRef.current?.scrollTo({ top: 0 });
  };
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

  const bar = (k: { known: number; learning: number; total: number }) => (
    <span className="bar">
      <span className="bar-known" style={{ width: `${(100 * k.known) / Math.max(1, k.total)}%` }} />
      <span className="bar-learning" style={{ width: `${(100 * k.learning) / Math.max(1, k.total)}%` }} />
    </span>
  );

  const subjects = mapSubjects(content.syllabus);
  const sub = subjects.find((x) => x.id === subject);
  const cls = active ? "screen page" : "screen page hidden";

  // A subject's own page: its progress, then its topics (tap a topic to list its lessons).
  if (sub) {
    const k = counts(sub.children.flatMap((c) => conceptsUnder(content, c)));
    return (
      <div className={cls} ref={pageRef} key={sub.id}>
        <button className="back" onClick={() => go(null)}>
          ‹ Map
        </button>
        <LargeTitle title={sub.title} />
        <div className="subject-head" style={{ ["--accent" as string]: domainColor(sub.id) }}>
          <span className="subject-badge">
            <SubjectIcon id={sub.id} size={34} />
          </span>
          <span className="grow">
            <span className="muted small">
              {k.known} known · {k.learning} learning · {k.total} lessons
            </span>
            {bar(k)}
          </span>
        </div>
        <div className="map-domain" style={{ ["--accent" as string]: domainColor(sub.id) }}>
          {sub.children.map((t) => renderNode(t, 0))}
        </div>
      </div>
    );
  }

  // The grid: one square per subject, two to a row, and a last square with progress across everything.
  const all = counts(Object.keys(nodes).filter((id) => nodes[id].kind === "concept"));
  return (
    <div className={cls} ref={pageRef} key="grid">
      <LargeTitle title="Map" />
      <p className="muted page-sub">
        <span className="dot known" /> known <span className="dot learning" /> learning <span className="dot new" /> new
      </p>
      <div className="tiles">
        {subjects.map(({ id, short, children }) => {
          const k = counts(children.flatMap((c) => conceptsUnder(content, c)));
          return (
            <button className="tile" key={id} style={{ ["--accent" as string]: domainColor(id) }} onClick={() => go(id)}>
              <span className="tile-icon">
                <SubjectIcon id={id} size={30} />
              </span>
              <span className="tile-name">{short}</span>
              <span className="tile-meta">
                {k.known}/{k.total} known
                <br />
                {k.learning} learning
              </span>
              {bar(k)}
            </button>
          );
        })}
        <div className="tile tile-all">
          <span className="tile-icon">
            <SubjectIcon id="all" size={30} />
          </span>
          <span className="tile-name">Everything</span>
          <span className="tile-meta">
            {all.known}/{all.total} known
            <br />
            {all.learning} learning
          </span>
          {bar(all)}
        </div>
      </div>
    </div>
  );
}
