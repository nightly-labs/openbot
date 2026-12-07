export interface ObjectRestoreState {
  readonly tables: Record<string, number>;
  readonly tableDigests: Record<string, string>;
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

async function sha256(lines: readonly string[]): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(lines.join("\n"))));
}

function tableRows(storage: DurableObjectStorage): [string, string[]][] {
  return storage.sql
    .exec<{ name: string }>(USER_TABLES)
    .toArray()
    .map(({ name }) => [
      name,
      storage.sql
        .exec(`SELECT * FROM ${quotedName(name)}`)
        .toArray()
        .map((row) => JSON.stringify(row))
        .sort(),
    ]);
}

async function objectRestoreState(storage: DurableObjectStorage): Promise<ObjectRestoreState> {
  const read = tableRows(storage);
  const alarm = await storage.getAlarm();
  const tables: Record<string, number> = {};
  const tableDigests: Record<string, string> = {};
  for (const [name, rows] of read) {
    tables[name] = rows.length;
    tableDigests[name] = await sha256(rows);
  }
  const digest = await sha256(read.flatMap(([name, rows]) => [name, ...rows]));
  return { tables, tableDigests, digest, alarm };
}

export async function objectRestorePoint(
  storage: DurableObjectStorage,
  at: number | null,
): Promise<ObjectRestorePoint> {
  const bookmark = at === null ? await storage.getCurrentBookmark() : await storage.getBookmarkForTime(at);
  return { bookmark, state: await objectRestoreState(storage) };
}
