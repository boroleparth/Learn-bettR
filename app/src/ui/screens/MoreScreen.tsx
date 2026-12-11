import { LargeTitle } from "../LargeTitle";
import { useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../db/db";
import { setSetting, useSettings } from "../../db/settings";
import { exportBackup, importBackup, parseBackup, resetProgress, shareOrDownload } from "../../db/backup";
import { mainDomains } from "../../content/load";
import { useApp } from "../app-context";
import { domainColor } from "../theme";
import { InstallHelp, isStandalone } from "./Onboarding";
import { AccountSection } from "./AccountSection";
import { replaceRemoteProgress, useSyncStatus } from "../../sync/sync";

const NEW_PER_DAY = [5, 10, 15, 20, 30];

export function MoreScreen({ active, needRefresh, onUpdate }: { active: boolean; needRefresh: boolean; onUpdate: () => void }) {
  const { content, openFocus, toggleBookmark, toast } = useApp();
  const settings = useSettings();
  const bookmarks = useLiveQuery(() => db.bookmarks.orderBy("createdAt").reverse().filter((b) => !b.deleted).toArray(), []);
  const flags = useLiveQuery(() => db.flags.orderBy("createdAt").reverse().filter((f) => !f.deleted).toArray(), []);
  const stats = useLiveQuery(async () => ({
    reviews: await db.reviewLog.count(),
    learned: await db.conceptState.count(),
  }), []);
  const fileInput = useRef<HTMLInputElement>(null);
  const sync = useSyncStatus();
  const signedIn = sync.phase !== "off" && sync.phase !== "signed-out";
  if (!settings) return null;

  const nodes = content.syllabus.nodes;
  const titleOf = (cardId: string) => {
    const c = content.concepts[content.cardConcept[cardId]];
    return c ? `${c.title} · card ${cardId.split("#")[1]}` : cardId;
  };

  const onImport = async (file: File) => {
    try {
      const backup = parseBackup(await file.text());
      if (!confirm(`Replace all progress on this device with the backup from ${backup.exportedAt.slice(0, 10)}?`)) return;
      await importBackup(backup);
      await replaceRemoteProgress().catch(() => toast("Restored here; couldn't update the synced copy."));
      toast("Progress restored. Reloading…");
      setTimeout(() => location.reload(), 800);
    } catch (e) {
      alert((e as Error).message);
    }
  };

  return (
    <div className={active ? "screen page" : "screen page hidden"}>
      <LargeTitle title="More" />

      {needRefresh && (
        <button className="banner" onClick={onUpdate}>
          A new version is ready. Tap to update.
        </button>
      )}

      <AccountSection />

      <section className="group">
        <h3>New concepts per day</h3>
        <div className="chips">
          {NEW_PER_DAY.map((n) => (
            <button key={n} className={settings.newPerDay === n ? "chip primary" : "chip"} onClick={() => void setSetting("newPerDay", n)}>
              {n}
            </button>
          ))}
        </div>
        <p className="muted small">Reviews always come first; this only limits new lessons.</p>
      </section>

      <section className="group">
        <h3>Domains in the feed</h3>
        {mainDomains(content.syllabus).map((d) => {
          const on = !settings.disabledDomains.includes(d);
          return (
            <label className="row" key={d}>
              <span className="dot" style={{ background: domainColor(d) }} />
              <span className="grow">{nodes[d].title}</span>
              <input
                type="checkbox"
                className="switch"
                checked={on}
                onChange={() =>
                  void setSetting(
                    "disabledDomains",
                    on ? [...settings.disabledDomains, d] : settings.disabledDomains.filter((x) => x !== d),
                  )
                }
              />
            </label>
          );
        })}
      </section>

      <section className="group">
        <h3>Bookmarks ({bookmarks?.length ?? 0})</h3>
        {bookmarks?.length === 0 && <p className="muted small">Tap ☆ on any card to keep it here.</p>}
        {bookmarks?.map((b) => (
          <div className="row" key={b.cardId}>
            <button className="grow link-row" onClick={() => openFocus(content.cardConcept[b.cardId], b.cardId)}>
              {titleOf(b.cardId)}
            </button>
            <button className="chip" onClick={() => toggleBookmark(b.cardId)}>
              Remove
            </button>
          </div>
        ))}
      </section>

      <section className="group">
        <h3>Flagged cards ({flags?.length ?? 0})</h3>
        {flags?.length === 0 && <p className="muted small">Tap ⚑ on a card that's wrong or unclear.</p>}
        {flags?.map((f) => (
          <div className="row" key={f.id}>
            <button className="grow link-row" onClick={() => openFocus(content.cardConcept[f.cardId], f.cardId)}>
              {titleOf(f.cardId)} <span className="muted small">({f.reason})</span>
            </button>
            <button className="chip" onClick={() => void db.flags.update(f.id, { deleted: true, updatedAt: Date.now() })}>
              Clear
            </button>
          </div>
        ))}
      </section>

      <section className="group">
        <h3>Backup</h3>
        <p className="muted small">
          {signedIn
            ? "Your progress syncs to your account. A backup file is still handy now and then."
            : "Your progress lives on this device. Export a backup now and then, or sign in to sync."}</p>
        <div className="chips">
          <button className="chip primary" onClick={() => void exportBackup().then(shareOrDownload)}>
            Export progress
          </button>
          <button className="chip" onClick={() => fileInput.current?.click()}>
            Import…
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImport(f);
              e.target.value = "";
            }}
          />
        </div>
      </section>

      {!isStandalone() && (
        <section className="group">
          <h3>Install the app</h3>
          <InstallHelp />
        </section>
      )}

      <section className="group">
        <h3>About</h3>
        <p className="muted small">
          {stats?.learned ?? 0} concepts learned · {stats?.reviews ?? 0} reviews
          <br />
          {Object.keys(content.packs).length} packs available · content {content.version}
        </p>
        <button
          className="chip danger"
          onClick={() => {
            if (confirm(signedIn ? "Erase all progress on this device and in your account? Settings are kept." : "Erase all progress on this device? Settings are kept.") && confirm("Really erase? This can't be undone without a backup.")) {
              void resetProgress()
                .then(() => replaceRemoteProgress())
                .finally(() => location.reload());
            }
          }}
        >
          Reset progress
        </button>
      </section>
    </div>
  );
}
