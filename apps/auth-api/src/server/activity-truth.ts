export type ActivityTruthMode = "off" | "object";

export type ActivityKind = "auth" | "watch";

export interface ActivityRow {
  readonly kind: ActivityKind;
  readonly id: string;
  readonly used_at: number;
}

export const ACTIVITY_COPY_GAP_MS = 5 * 60_000;
export const ACTIVITY_COPY_ROWS = 500;

const ACTIVITY_STATEMENT_ROWS = 100;

const COPY_AUTH = `UPDATE auth_sessions SET last_used_at = o.used_at
FROM (
  SELECT json_extract(value, '$[0]') AS id, json_extract(value, '$[1]') AS used_at FROM json_each(?1)
) AS o
WHERE auth_sessions.id = o.id AND auth_sessions.last_used_at < o.used_at`;

const COPY_WATCH = `UPDATE watch_sessions SET last_used_at = o.used_at
FROM (
  SELECT json_extract(value, '$[0]') AS id, json_extract(value, '$[1]') AS used_at FROM json_each(?1)
) AS o
WHERE watch_sessions.watch_session_id = o.id AND watch_sessions.revoked_at IS NULL
  AND watch_sessions.last_used_at < o.used_at`;

export function activityTruthMode(env: {
  readonly ACTIVITY_TRUTH_MODE?: string | undefined;
  readonly ACCOUNT_LIVE?: unknown;
}): ActivityTruthMode {
  return env.ACTIVITY_TRUTH_MODE?.trim() === "object" && env.ACCOUNT_LIVE ? "object" : "off";
}

function chunks<A>(values: readonly A[], size: number): A[][] {
  const result: A[][] = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

function statements(database: D1Database, sql: string, rows: readonly ActivityRow[]): D1PreparedStatement[] {
  return chunks(rows, ACTIVITY_STATEMENT_ROWS).map((group) =>
    database.prepare(sql).bind(JSON.stringify(group.map((row) => [row.id, row.used_at]))),
  );
}

export async function copyActivity(database: D1Database, rows: readonly ActivityRow[]): Promise<boolean> {
  if (rows.length === 0) return true;
  try {
    await database.batch([
      ...statements(
        database,
        COPY_AUTH,
        rows.filter((row) => row.kind === "auth"),
      ),
      ...statements(
        database,
        COPY_WATCH,
        rows.filter((row) => row.kind === "watch"),
      ),
    ]);
    return true;
  } catch {
    return false;
  }
}
