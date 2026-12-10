import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { db, TABLES } from "../db/db";
import { supabase } from "./client";
import { rowsToApply, SYNC_TABLES, syncTable, toRemote, type RemoteRow } from "./tables";

// Local-first sync (docs/APP-DESIGN.md §7.3). The app only ever reads and writes
// IndexedDB; this module pushes rows changed since the last push and pulls rows
// the server got since the last pull. Latest updatedAt wins per row.

export type SyncPhase = "off" | "signed-out" | "idle" | "syncing" | "error";

export interface SyncStatus {
  phase: SyncPhase;
  email: string | null;
  lastSyncedAt: number | null;
  error: string | null;
}

let status: SyncStatus = {
  phase: supabase ? "signed-out" : "off",
  email: null,
  lastSyncedAt: null,
  error: null,
};
const listeners = new Set<() => void>();
const setStatus = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
};
export const useSyncStatus = (): SyncStatus =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => status,
  );

// Per-device bookkeeping. Kept out of IndexedDB's settings table because that table syncs.
const META_KEY = "learn-bettr-sync";
interface Meta {
  userId: string | null;
  pushMark: number; // device ms: rows newer than this still need pushing
  pullCursor: string | null; // server timestamp of the newest row pulled
  lastSyncedAt: number | null;
}
const readMeta = (): Meta => {
  try {
    return { userId: null, pushMark: 0, pullCursor: null, lastSyncedAt: null, ...JSON.parse(localStorage.getItem(META_KEY) ?? "{}") };
  } catch {
    return { userId: null, pushMark: 0, pullCursor: null, lastSyncedAt: null };
  }
};
const writeMeta = (m: Meta) => localStorage.setItem(META_KEY, JSON.stringify(m));

const PAGE = 500;
const OVERLAP_MS = 10_000; // re-read a little behind each cursor; applying a row twice is harmless

async function push(since: number): Promise<number> {
  const client = supabase!;
  let sent = 0;
  for (const t of SYNC_TABLES) {
    const rows = (await db.table(t.name).where(t.ts).above(since).toArray()) as Record<string, unknown>[];
    for (let i = 0; i < rows.length; i += PAGE) {
      const batch = rows.slice(i, i + PAGE).map((r) => toRemote(r, t));
      const { error } = await client.from("user_rows").upsert(batch, { onConflict: "user_id,tbl,key", ignoreDuplicates: false });
      if (error) throw new Error(error.message);
      sent += batch.length;
    }
  }
  return sent;
}

async function pull(cursor: string | null): Promise<string | null> {
  const client = supabase!;
  let since = cursor ? new Date(new Date(cursor).getTime() - OVERLAP_MS).toISOString() : null;
  let newest = cursor;
  for (;;) {
    let q = client.from("user_rows").select("tbl,key,data,updated_at,server_at").order("server_at").limit(PAGE);
    if (since) q = q.gt("server_at", since);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as RemoteRow[];
    if (!rows.length) break;
    const byTable = new Map<string, RemoteRow[]>();
    for (const r of rows) byTable.set(r.tbl, [...(byTable.get(r.tbl) ?? []), r]);
    for (const [name, remote] of byTable) {
      const t = syncTable(name);
      if (!t) continue;
      const table = db.table(t.name);
      await db.transaction("rw", table, async () => {
        const local = (await table.bulkGet(remote.map((r) => r.key))) as (Record<string, unknown> | undefined)[];
        const apply = rowsToApply(remote, new Map(remote.map((r, i) => [r.key, local[i]])), t);
        if (apply.length) await table.bulkPut(apply);
      });
    }
    newest = rows[rows.length - 1].server_at ?? newest;
    if (rows.length < PAGE) break;
    since = newest;
  }
  return newest;
}

let running: Promise<void> | null = null;
let again = false;

/** Push then pull. Safe to call often: overlapping calls collapse into one more run. */
export function syncNow(): Promise<void> {
  if (!supabase || !status.email) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      setStatus({ phase: "syncing", error: null });
      try {
        const meta = readMeta();
        const started = Date.now();
        await push(Math.max(0, meta.pushMark - OVERLAP_MS));
        const pullCursor = await pull(meta.pullCursor);
        const next = { ...readMeta(), pushMark: started, pullCursor, lastSyncedAt: Date.now() };
        writeMeta(next);
        setStatus({ phase: "idle", lastSyncedAt: next.lastSyncedAt });
      } catch (e) {
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        setStatus({ phase: "error", error: offline ? "Offline. Will sync when you're back online." : (e as Error).message });
      }
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Sync a few seconds after the last local change. */
export function scheduleSync(delayMs = 5000): void {
  if (!supabase || !status.email) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), delayMs);
}

async function clearLocalProgress(): Promise<void> {
  await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) await db.table(t).clear();
  });
}

async function onSession(session: Session | null): Promise<void> {
  if (!session) {
    setStatus({ phase: "signed-out", email: null });
    return;
  }
  const meta = readMeta();
  if (meta.userId !== session.user.id) {
    // A different person signed in on this device: don't mix their progress.
    if (meta.userId) await clearLocalProgress();
    // First sign-in on this device: push everything already here, pull everything.
    writeMeta({ userId: session.user.id, pushMark: 0, pullCursor: null, lastSyncedAt: null });
  }
  setStatus({ phase: "idle", email: session.user.email ?? null, lastSyncedAt: readMeta().lastSyncedAt });
  await syncNow();
}

let started = false;
/** Call once at app start. Syncs on sign-in, on local changes, every 2 minutes, and when the app is hidden. */
export function startSync(): void {
  if (!supabase || started) return;
  started = true;
  for (const t of SYNC_TABLES) {
    const table = db.table(t.name);
    table.hook("creating", () => scheduleSync());
    table.hook("updating", () => scheduleSync());
  }
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "SIGNED_OUT") {
      // run outside the auth callback, as supabase-js advises
      setTimeout(() => void onSession(session), 0);
    }
  });
  setInterval(() => {
    if (document.visibilityState === "visible") void syncNow();
  }, 120_000);
  document.addEventListener("visibilitychange", () => void syncNow());
  window.addEventListener("online", () => void syncNow());
}

export async function signIn(email: string, password: string): Promise<void> {
  if (!supabase) throw new Error("Sync isn't set up in this build.");
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    if (error.message === "Invalid login credentials") throw new Error("Wrong email or password.");
    if (/fetch/i.test(error.message)) throw new Error("Couldn't reach the server. Check your connection.");
    throw new Error(error.message);
  }
}

/** Pushes what's left, then signs out. Progress stays on the device. */
export async function signOut(): Promise<void> {
  if (!supabase) return;
  await syncNow();
  await supabase.auth.signOut();
}

/** After a reset or a backup import: make the server match this device for progress rows. */
export async function replaceRemoteProgress(): Promise<void> {
  if (!supabase || !status.email) return;
  const { error } = await supabase.from("user_rows").delete().neq("tbl", "settings");
  if (error) throw new Error(error.message);
  writeMeta({ ...readMeta(), pushMark: 0 });
  await syncNow();
}

