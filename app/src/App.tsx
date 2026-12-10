import { useCallback, useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useRegisterSW } from "virtual:pwa-register/react";
import { loadContent } from "./content/load";
import type { Content } from "./content/types";
import { db } from "./db/db";
import { useSettings } from "./db/settings";
import { AppContext, type AppActions } from "./ui/app-context";
import { FeedView } from "./ui/screens/FeedView";
import { FocusView } from "./ui/screens/FocusView";
import { MapScreen } from "./ui/screens/MapScreen";
import { MoreScreen } from "./ui/screens/MoreScreen";
import { Onboarding } from "./ui/screens/Onboarding";
import { FlagSheet, RelearnSheet } from "./ui/screens/Sheets";
import { FeedIcon, MapIcon, MoreIcon } from "./ui/icons";

type Tab = "feed" | "map" | "more";

export function App() {
  const [content, setContent] = useState<Content | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("feed");
  const [focus, setFocus] = useState<{ conceptId: string; cardId?: string } | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [flagFor, setFlagFor] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const settings = useSettings();
  const bookmarkRows = useLiveQuery(() => db.bookmarks.filter((b) => !b.deleted).toArray(), []);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // New versions install by themselves and the page reloads; also look for one every 30 minutes.
    onRegisteredSW: (_url, reg) => reg && setInterval(() => void reg.update(), 30 * 60 * 1000),
  });

  useEffect(() => {
    loadContent().then(setContent, (e: Error) => setError(e.message));
    void navigator.storage?.persist?.();
    // keep the history table small
    void db.history
      .orderBy("seenAt")
      .reverse()
      .offset(500)
      .primaryKeys()
      .then((keys) => db.history.bulkDelete(keys));
  }, []);

  const toast = useCallback((text: string) => {
    setToastText(text);
    setTimeout(() => setToastText((t) => (t === text ? null : t)), 2200);
  }, []);

  const bookmarks = useMemo(() => new Set((bookmarkRows ?? []).map((b) => b.cardId)), [bookmarkRows]);

  const actions: AppActions | null = useMemo(
    () =>
      content && {
        content,
        bookmarks,
        toggleBookmark: (cardId: string) => {
          const now = Date.now();
          const on = bookmarks.has(cardId);
          void db.bookmarks.put({ cardId, createdAt: now, deleted: on, updatedAt: now });
          toast(on ? "Bookmark removed" : "Bookmarked");
        },
        openFocus: (conceptId: string, cardId?: string) => {
          setSheet(null);
          setFocus({ conceptId, cardId });
        },
        openSheet: setSheet,
        openFlag: setFlagFor,
        toast,
      },
    [content, bookmarks, toast],
  );

  if (error) {
    return (
      <div className="fatal">
        <h2>Couldn't load the cards</h2>
        <p>{error}</p>
        <button className="chip primary" onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    );
  }
  if (!actions || !settings) return <div className="fatal muted">Loading…</div>;

  return (
    <AppContext.Provider value={actions}>
      <div className="app">
        <main className="screens">
          <FeedView active={tab === "feed"} />
          <MapScreen active={tab === "map"} />
          <MoreScreen active={tab === "more"} needRefresh={needRefresh} onUpdate={() => void updateServiceWorker(true)} />
        </main>
        <nav className="tabbar">
          {(["feed", "map", "more"] as const).map((t) => (
            <button key={t} className={tab === t ? "tab on" : "tab"} onClick={() => setTab(t)}>
              <span className="tab-icon">{t === "feed" ? <FeedIcon /> : t === "map" ? <MapIcon /> : <MoreIcon />}</span>
              {t === "feed" ? "Feed" : t === "map" ? "Map" : "More"}
              {t === "more" && needRefresh && <span className="badge" />}
            </button>
          ))}
        </nav>
        {focus && <FocusView key={focus.conceptId} conceptId={focus.conceptId} startCardId={focus.cardId} onClose={() => setFocus(null)} />}
        {sheet && <RelearnSheet cardId={sheet} onClose={() => setSheet(null)} />}
        {flagFor && <FlagSheet cardId={flagFor} onClose={() => setFlagFor(null)} />}
        {!settings.onboarded && <Onboarding />}
        {toastText && <div className="toast">{toastText}</div>}
      </div>
    </AppContext.Provider>
  );
}
