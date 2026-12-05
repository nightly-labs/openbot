export interface ObjectRestoreState {
  readonly tables: Record<string, number>;
  readonly digest: string;
  readonly alarm: number | null;
}

export interface ObjectRestorePoint {
  readonly bookmark: string;
  readonly state: ObjectRestoreState;
}

export const OBJECT_RESTORE_RESTART = "Restart after a point-in-time restore.";

const USER_TABLES = `SELECT name FROM sqlite_master
  WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'
  ORDER BY name`;

function quotedName(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function objectRestoreState(storage: DurableObjectStorage): Promise<ObjectRestoreState> {
  const tables: Record<string, number> = {};
  const lines: string[] = [];
  for (const { name } of storage.sql.exec<{ name: string }>(USER_TABLES).toArray()) {
    const rows = storage.sql
      .exec(`SELECT * FROM ${quotedName(name)}`)
      .toArray()
      .map((row) => JSON.stringify(row))
      .sort();
    tables[name] = rows.length;
    lines.push(name, ...rows);
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(lines.join("\n")));
  return { tables, digest: hex(digest), alarm: await storage.getAlarm() };
}

export async function objectRestorePoint(
  storage: DurableObjectStorage,
  at: number | null,
): Promise<ObjectRestorePoint> {
  const bookmark = at === null ? await storage.getCurrentBookmark() : await storage.getBookmarkForTime(at);
  return { bookmark, state: await objectRestoreState(storage) };
}
