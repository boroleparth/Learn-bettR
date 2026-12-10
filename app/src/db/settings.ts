import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./db";

export interface Settings {
  newPerDay: number;
  /** main-feed domains switched off by the user */
  disabledDomains: string[];
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 15,
  disabledDomains: [],
  onboarded: false,
};

export async function readSettings(): Promise<Settings> {
  const rows = await db.settings.toArray();
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) s[r.key] = r.value;
  return s as unknown as Settings;
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  await db.settings.put({ key, value, updatedAt: Date.now() });
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(readSettings, []);
}
