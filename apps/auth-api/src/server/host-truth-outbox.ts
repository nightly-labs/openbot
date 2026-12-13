import type { HostTruthOutboxRow } from "./host-truth-object";

export type HostTruthSource = "d1" | "drain" | "object";

export const HOST_TRUTH_OUTBOX_GAP_MS = 5 * 60_000;

const OUTBOX_STATEMENT_ROWS = 100;
const OUTBOX_RETRY_MS = 30_000;
const OUTBOX_RETRY_CAP_MS = 30 * 60_000;
const OUTBOX_RETRY_JITTER_MS = 15_000;
const OUTBOX_RETRY_TRIES = 8;
const OUTBOX_RETRY_PAUSE_MS = 60 * 60_000;

const COPY_SESSIONS = `WITH o AS (
  SELECT CAST(key AS INTEGER) AS ord,
    json_extract(value, '$.session_id') AS session_id,
    json_extract(value, '$.host_id') AS host_id,
    json_extract(value, '$.user_id') AS user_id,
    json_extract(value, '$.membership_id') AS membership_id,
    json_extract(value, '$.auth_session_hash') AS auth_session_hash,
    json_extract(value, '$.started_at') AS started_at,
    json_extract(value, '$.expires_at') AS expires_at,
    json_extract(value, '$.ended_at') AS ended_at
  FROM json_each(?1)
)
INSERT INTO remote_sessions(session_id, host_id, user_id, membership_id, started_at, expires_at, ended_at, auth_session_hash)
SELECT o.session_id, o.host_id, o.user_id, o.membership_id, o.started_at, o.expires_at,
  CASE
    WHEN o.ended_at IS NOT NULL THEN o.ended_at
    WHEN o.auth_session_hash IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM auth_sessions a
       WHERE a.token_hash = o.auth_session_hash AND a.user_id = o.user_id AND a.revoked_at IS NULL AND a.expires_at > ?2
    ) THEN ?2
    WHEN NOT EXISTS(
      SELECT 1 FROM remote_memberships m WHERE m.membership_id = o.membership_id AND m.status = 'active'
    ) THEN ?2
    WHEN EXISTS(
      SELECT 1 FROM remote_sessions s
       WHERE s.host_id = o.host_id AND s.user_id = o.user_id AND s.auth_session_hash IS o.auth_session_hash
         AND s.ended_at IS NULL AND s.session_id <> o.session_id
         AND s.session_id NOT IN (SELECT session_id FROM o WHERE ended_at IS NOT NULL)
    ) THEN ?2
    ELSE NULL
  END,
  o.auth_session_hash
FROM o
WHERE EXISTS(SELECT 1 FROM remote_memberships m WHERE m.membership_id = o.membership_id AND m.host_id = o.host_id)
  AND EXISTS(SELECT 1 FROM users u WHERE u.id = o.user_id)
ORDER BY o.ended_at IS NULL, o.ord
ON CONFLICT(session_id) DO UPDATE SET ended_at = coalesce(remote_sessions.ended_at, excluded.ended_at)
RETURNING session_id, ended_at`;

const END_EVENTS = `WITH o AS (
  SELECT json_extract(value, '$.session_id') AS session_id,
    json_extract(value, '$.host_id') AS host_id
  FROM json_each(?1)
  WHERE json_extract(value, '$.ended_at') IS NULL
)
INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
SELECT lower(hex(randomblob(16))),
  json_object('type', 'remote-session-ended', 'hostId', o.host_id, 'sessionId', o.session_id),
  ?2, 0, ?2
FROM o
WHERE NOT EXISTS(
  SELECT 1 FROM remote_sessions s
   WHERE s.session_id = o.session_id AND (s.ended_at IS NULL OR s.ended_at <> ?2)
)`;

const CLOSED_END_EVENTS = `WITH o AS (
  SELECT json_extract(value, '$.session_id') AS session_id,
    json_extract(value, '$.host_id') AS host_id,
    json_extract(value, '$.closed_at') AS closed_at
  FROM json_each(?1)
)
INSERT INTO remote_auth_events(event_id, payload, created_at, attempts, next_attempt_at)
SELECT 'session-ended:' || o.session_id || ':' || o.closed_at,
  json_object('type', 'remote-session-ended', 'hostId', o.host_id, 'sessionId', o.session_id),
  ?2, 0, ?2
FROM o
WHERE NOT EXISTS(
  SELECT 1 FROM remote_sessions s
   WHERE s.session_id = o.session_id AND (s.ended_at IS NULL OR s.ended_at <> o.closed_at)
)
ON CONFLICT(event_id) DO NOTHING`;

export function hostTruthSource(env: { readonly HOST_TRUTH_SOURCE?: string | undefined }): HostTruthSource {
  const source = env.HOST_TRUTH_SOURCE?.trim();
  return source === "object" || source === "drain" ? source : "d1";
}

export function outboxRetryAt(failedAt: number, failures: number, random: () => number = Math.random): number {
  const delay =
    failures >= OUTBOX_RETRY_TRIES
      ? OUTBOX_RETRY_PAUSE_MS
      : Math.min(OUTBOX_RETRY_MS * 2 ** Math.max(0, failures - 1), OUTBOX_RETRY_CAP_MS);
  return failedAt + delay + Math.floor(random() * OUTBOX_RETRY_JITTER_MS);
}

export function outboxRetriesSpent(failures: number): boolean {
  return failures >= OUTBOX_RETRY_TRIES;
}

function chunks<A>(values: readonly A[], size: number): A[][] {
  const result: A[][] = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

export type OutboxFlush =
  | { readonly copied: false }
  | { readonly copied: true; readonly diverged: boolean; readonly bookmark: string | null };

type CopiedSession = { session_id: string; ended_at: number | null };

interface ClosedSession {
  readonly session_id: string;
  readonly host_id: string;
  readonly closed_at: number;
}

function diverged(rows: readonly HostTruthOutboxRow[], copied: readonly CopiedSession[]): boolean {
  const open = new Set(copied.flatMap((row) => (row.ended_at === null ? [row.session_id] : [])));
  return rows.some((row) => row.ended_at === null && !open.has(row.session_id));
}

function closedAt(row: HostTruthOutboxRow, copiedEnd: number | null | undefined, now: number): number | null {
  if (row.ended_at !== null || copiedEnd === null) return null;
  if (copiedEnd === undefined) return now;
  return copiedEnd >= row.queued_at ? copiedEnd : null;
}

function closedSessions(rows: readonly HostTruthOutboxRow[], copied: readonly CopiedSession[], now: number) {
  const endedAt = new Map(copied.map((row) => [row.session_id, row.ended_at]));
  return rows.flatMap((row): ClosedSession[] => {
    const closed = closedAt(row, endedAt.get(row.session_id), now);
    return closed === null ? [] : [{ session_id: row.session_id, host_id: row.host_id, closed_at: closed }];
  });
}

export async function copyHostTruthGroups(
  database: D1Database,
  groups: readonly (readonly HostTruthOutboxRow[])[],
  now: number,
): Promise<OutboxFlush[]> {
  const rows = groups
    .flat()
    .toSorted((left, right) => Number(left.ended_at === null) - Number(right.ended_at === null));
  if (rows.length === 0) return groups.map(() => ({ copied: true, diverged: false, bookmark: null }));
  try {
    const session = database.withSession("first-primary");
    const results = await session.batch<CopiedSession>(
      chunks(rows, OUTBOX_STATEMENT_ROWS).map((group) =>
        session.prepare(COPY_SESSIONS).bind(JSON.stringify(group), now),
      ),
    );
    const copied = results.flatMap((result) => result.results ?? []);
    const closed = closedSessions(rows, copied, now);
    if (closed.length > 0) {
      await session.batch(
        chunks(closed, OUTBOX_STATEMENT_ROWS).map((group) =>
          session.prepare(CLOSED_END_EVENTS).bind(JSON.stringify(group), now),
        ),
      );
    }
    const bookmark = session.getBookmark();
    return groups.map((group) => ({ copied: true, diverged: diverged(group, copied), bookmark }));
  } catch {
    return groups.map(() => ({ copied: false }));
  }
}

export async function flushHostTruthOutbox(
  database: D1Database,
  rows: readonly HostTruthOutboxRow[],
  now: number,
  lean = false,
): Promise<OutboxFlush> {
  if (rows.length === 0) return { copied: true, diverged: false, bookmark: null };
  if (lean) {
    const [flushed] = await copyHostTruthGroups(database, [rows], now);
    return flushed ?? { copied: false };
  }
  try {
    const session = database.withSession("first-primary");
    const results = await session.batch<CopiedSession>(
      chunks(rows, OUTBOX_STATEMENT_ROWS).flatMap((group) => {
        const values = JSON.stringify(group);
        return [session.prepare(COPY_SESSIONS).bind(values, now), session.prepare(END_EVENTS).bind(values, now)];
      }),
    );
    return {
      copied: true,
      diverged: diverged(
        rows,
        results.flatMap((result) => result.results ?? []),
      ),
      bookmark: session.getBookmark(),
    };
  } catch {
    return { copied: false };
  }
}
