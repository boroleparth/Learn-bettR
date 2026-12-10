import type { TableName } from "../db/db";

/** The tables that sync, their primary key, and the field that says how new a row is. */
export interface SyncTable {
  name: Exclude<TableName, "history">;
  key: string;
  ts: string;
}

export const SYNC_TABLES: SyncTable[] = [
  { name: "cardState", key: "cardId", ts: "updatedAt" },
  { name: "reviewLog", key: "id", ts: "reviewedAt" }, // append-only
  { name: "conceptState", key: "conceptId", ts: "updatedAt" },
  { name: "bookmarks", key: "cardId", ts: "updatedAt" },
  { name: "flags", key: "id", ts: "updatedAt" },
  { name: "settings", key: "key", ts: "updatedAt" },
];

export const syncTable = (name: string): SyncTable | undefined => SYNC_TABLES.find((t) => t.name === name);

export interface RemoteRow {
  tbl: string;
  key: string;
  data: Record<string, unknown>;
  updated_at: number;
  server_at?: string;
}

export const tsOf = (row: Record<string, unknown>, t: SyncTable): number => Number(row[t.ts] ?? 0);

/** Turn a local row into the server's shape. */
export function toRemote(row: Record<string, unknown>, t: SyncTable): RemoteRow {
  return { tbl: t.name, key: String(row[t.key]), data: row, updated_at: tsOf(row, t) };
}

/**
 * Decide which pulled rows to write locally: a remote row wins when it is newer
 * than the local one (or there is none). Ties keep the local row.
 */
export function rowsToApply(
  remote: RemoteRow[],
  local: Map<string, Record<string, unknown> | undefined>,
  t: SyncTable,
): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const r of remote) {
    const mine = local.get(r.key);
    if (!mine || Number(r.updated_at) > tsOf(mine, t)) out.push({ ...r.data, [t.key]: r.key });
  }
  return out;
}
