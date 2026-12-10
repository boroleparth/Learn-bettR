import { db, TABLES } from "./db";

export interface Backup {
  app: "learn-bettr";
  schema: 1;
  exportedAt: string;
  tables: Record<string, unknown[]>;
}

export async function exportBackup(): Promise<Backup> {
  const tables: Record<string, unknown[]> = {};
  for (const t of TABLES) tables[t] = await db.table(t).toArray();
  return { app: "learn-bettr", schema: 1, exportedAt: new Date().toISOString(), tables };
}

export function parseBackup(text: string): Backup {
  const data = JSON.parse(text) as Partial<Backup>;
  if (data.app !== "learn-bettr" || data.schema !== 1 || typeof data.tables !== "object" || !data.tables) {
    throw new Error("This file isn't a Learn-bettR backup.");
  }
  return data as Backup;
}

/** Replaces all progress on this device with the backup's contents. */
export async function importBackup(backup: Backup): Promise<void> {
  await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      const rows = backup.tables[t];
      if (Array.isArray(rows) && rows.length) await db.table(t).bulkPut(rows);
    }
  });
}

export async function resetProgress(): Promise<void> {
  await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) if (t !== "settings") await db.table(t).clear();
  });
}

export async function shareOrDownload(backup: Backup): Promise<void> {
  const name = `learn-bettr-backup-${backup.exportedAt.slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
  const file = new File([blob], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Learn-bettR backup" });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
