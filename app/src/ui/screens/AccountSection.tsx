import { useState } from "react";
import { signIn, signOut, syncNow, useSyncStatus } from "../../sync/sync";

const ago = (t: number | null) => {
  if (!t) return "not yet";
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return new Date(t).toLocaleString();
};

/** Sign-in and sync status, shown at the top of More. Hidden when the build has no Supabase settings. */
export function AccountSection() {
  const sync = useSyncStatus();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (sync.phase === "off") return null;

  if (sync.phase === "signed-out") {
    return (
      <section className="group">
        <h3>Sign in to sync</h3>
        <p className="muted small">Invite only. Signing in keeps your progress on all your devices; the app works without it.</p>
        <form
          className="signin"
          onSubmit={(e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            signIn(email, password)
              .catch((err: Error) => setError(err.message))
              .finally(() => setBusy(false));
          }}
        >
          <input className="field" type="email" autoComplete="username" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input
            className="field"
            type="password"
            autoComplete="current-password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p className="small error-text">{error}</p>}
          <button className="chip primary" type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="group">
      <h3>Account</h3>
      <p className="small">{sync.email}</p>
      <p className="muted small">
        {sync.phase === "syncing" ? "Syncing…" : sync.phase === "error" ? sync.error : `Synced ${ago(sync.lastSyncedAt)}`}
      </p>
      <div className="chips">
        <button className="chip" disabled={sync.phase === "syncing"} onClick={() => void syncNow()}>
          Sync now
        </button>
        <button className="chip" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </section>
  );
}
