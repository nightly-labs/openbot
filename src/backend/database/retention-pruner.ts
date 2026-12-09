import type { DatabaseCore } from "./database-core";
import { databaseRow, databaseRows, requiredNumberColumn, requiredStringColumn } from "./database-rows";
import { withTransaction } from "./sqlite-transaction";

export interface RetentionPruneResult {
  threadActivitiesRemoved: number;
  syncTombstonesRemoved: number;
}

export interface RetentionPruneCursor {
  scope: "thread" | "channel";
  afterOwnerId: string | null;
}

export interface RetentionPruneBatch extends RetentionPruneResult {
  next: RetentionPruneCursor | null;
}

const RETENTION_MS = 30 * 24 * 60 * 60_000;
const MAX_ACTIVITIES_PER_THREAD = 500;
const MAX_SYNC_TOMBSTONES_PER_OWNER = 1_001;
const OWNERS_PER_BATCH = 25;
const ROWS_PER_DELETE = 2_000;
const BATCH_MILLISECONDS = 15;

export const FIRST_RETENTION_PRUNE_CURSOR: RetentionPruneCursor = { scope: "thread", afterOwnerId: null };

export function pruneDatabaseRetention(core: DatabaseCore): RetentionPruneResult {
  const result: RetentionPruneResult = { threadActivitiesRemoved: 0, syncTombstonesRemoved: 0 };
  let cursor: RetentionPruneCursor | null = FIRST_RETENTION_PRUNE_CURSOR;
  while (cursor) {
    const batch = pruneDatabaseRetentionBatch(core, cursor);
    result.threadActivitiesRemoved += batch.threadActivitiesRemoved;
    result.syncTombstonesRemoved += batch.syncTombstonesRemoved;
    cursor = batch.next;
  }
  return result;
}

export function pruneDatabaseRetentionBatch(core: DatabaseCore, cursor: RetentionPruneCursor): RetentionPruneBatch {
  const db = core.connection;
  const owners = ownersAfter(core, cursor);
  const batch: RetentionPruneBatch = { threadActivitiesRemoved: 0, syncTombstonesRemoved: 0, next: null };
  const cutoffIso = new Date(Date.now() - RETENTION_MS).toISOString();
  const started = performance.now();
  for (const ownerId of owners) {
    const removed = withTransaction(db, () => {
      const activities = cursor.scope === "thread" ? pruneThreadActivities(core, ownerId, cutoffIso) : 0;
      const tombstones = pruneSyncTombstones(core, cursor.scope, ownerId);
      return { activities, tombstones };
    });
    batch.threadActivitiesRemoved += removed.activities;
    batch.syncTombstonesRemoved += removed.tombstones;
    if (removed.activities >= ROWS_PER_DELETE || removed.tombstones >= ROWS_PER_DELETE) {
      batch.next = { scope: cursor.scope, afterOwnerId: ownerBefore(owners, ownerId, cursor.afterOwnerId) };
      return batch;
    }
    if (performance.now() - started >= BATCH_MILLISECONDS) {
      batch.next = { scope: cursor.scope, afterOwnerId: ownerId };
      return batch;
    }
  }
  const last = owners.at(-1);
  if (owners.length === OWNERS_PER_BATCH && last !== undefined)
    batch.next = { scope: cursor.scope, afterOwnerId: last };
  else if (cursor.scope === "thread") batch.next = { scope: "channel", afterOwnerId: null };
  return batch;
}

function ownersAfter(core: DatabaseCore, cursor: RetentionPruneCursor): string[] {
  const table = cursor.scope === "thread" ? "projection_threads" : "projection_channels";
  const column = cursor.scope === "thread" ? "thread_id" : "channel_id";
  const rows =
    cursor.afterOwnerId === null
      ? core.statement(`SELECT ${column} FROM ${table} ORDER BY ${column} LIMIT ?`).all(OWNERS_PER_BATCH)
      : core
          .statement(`SELECT ${column} FROM ${table} WHERE ${column} > ? ORDER BY ${column} LIMIT ?`)
          .all(cursor.afterOwnerId, OWNERS_PER_BATCH);
  return databaseRows(rows).map((row) => requiredStringColumn(row, column));
}

function ownerBefore(owners: readonly string[], ownerId: string, afterOwnerId: string | null): string | null {
  const index = owners.indexOf(ownerId);
  return index > 0 ? (owners[index - 1] ?? afterOwnerId) : afterOwnerId;
}

function pruneThreadActivities(core: DatabaseCore, threadId: string, cutoffIso: string): number {
  const boundary = databaseRow(
    core
      .statement(
        `SELECT last_event_sequence FROM projection_thread_activities
         WHERE thread_id = ?
         ORDER BY last_event_sequence DESC
         LIMIT 1 OFFSET ?`,
      )
      .get(threadId, MAX_ACTIVITIES_PER_THREAD - 1),
  );
  if (!boundary) return 0;
  const cutoffSequence = requiredNumberColumn(boundary, "last_event_sequence");
  const expired = oldestExpiredActivities(core, threadId, cutoffSequence, cutoffIso);
  if (expired.length === 0) return 0;
  return Number(
    core
      .statement("DELETE FROM projection_thread_activities WHERE rowid IN (SELECT value FROM json_each(?))")
      .run(JSON.stringify(expired)).changes,
  );
}

function oldestExpiredActivities(
  core: DatabaseCore,
  threadId: string,
  cutoffSequence: number,
  cutoffIso: string,
): number[] {
  const oldest = core.connection.prepare(
    `SELECT rowid AS row_id, created_at FROM projection_thread_activities
     WHERE thread_id = ? AND last_event_sequence < ?
     ORDER BY last_event_sequence, rowid
     LIMIT ?`,
  );
  const expired: number[] = [];
  for (const value of oldest.iterate(threadId, cutoffSequence, ROWS_PER_DELETE)) {
    const row = databaseRow(value);
    if (!row || requiredStringColumn(row, "created_at") >= cutoffIso) break;
    expired.push(requiredNumberColumn(row, "row_id"));
  }
  return expired;
}

function pruneSyncTombstones(core: DatabaseCore, scope: "thread" | "channel", ownerId: string): number {
  const boundary = databaseRow(
    core
      .statement(
        `SELECT sequence FROM sync_message_changes
         WHERE scope = ? AND owner_id = ?
         ORDER BY sequence DESC
         LIMIT 1 OFFSET ?`,
      )
      .get(scope, ownerId, MAX_SYNC_TOMBSTONES_PER_OWNER),
  );
  if (!boundary) return 0;
  const cutoffSequence = requiredNumberColumn(boundary, "sequence");
  return Number(
    core
      .statement(
        `DELETE FROM sync_message_changes
         WHERE sequence IN (
           SELECT sequence FROM sync_message_changes
           WHERE scope = ? AND owner_id = ? AND sequence < ? AND deleted = 1
           LIMIT ?
         )`,
      )
      .run(scope, ownerId, cutoffSequence, ROWS_PER_DELETE).changes,
  );
}
