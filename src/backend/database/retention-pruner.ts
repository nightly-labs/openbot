import type { DatabaseCore } from "./database-core";
import { databaseRow, databaseRows, requiredNumberColumn, requiredStringColumn } from "./database-rows";
import { withTransaction } from "./sqlite-transaction";

export interface RetentionPruneOptions {
  nowMs?: number;
  retentionMs?: number;
  maxActivitiesPerThread?: number;
  maxSyncTombstonesPerOwner?: number;
}

export interface RetentionPruneResult {
  threadActivitiesRemoved: number;
  syncTombstonesRemoved: number;
}

const DEFAULT_RETENTION_MS = 30 * 24 * 60 * 60_000;
const DEFAULT_MAX_ACTIVITIES_PER_THREAD = 500;
const MIN_SYNC_TOMBSTONES_PER_OWNER = 1_001;
const DEFAULT_MAX_SYNC_TOMBSTONES_PER_OWNER = 1_001;

export function pruneDatabaseRetention(core: DatabaseCore, options: RetentionPruneOptions = {}): RetentionPruneResult {
  const nowMs = options.nowMs ?? Date.now();
  const retentionMs = options.retentionMs ?? DEFAULT_RETENTION_MS;
  const maxActivities = Math.max(0, options.maxActivitiesPerThread ?? DEFAULT_MAX_ACTIVITIES_PER_THREAD);
  const maxTombstones = Math.max(
    MIN_SYNC_TOMBSTONES_PER_OWNER,
    options.maxSyncTombstonesPerOwner ?? DEFAULT_MAX_SYNC_TOMBSTONES_PER_OWNER,
  );
  const cutoffIso = new Date(nowMs - retentionMs).toISOString();
  const db = core.connection;

  const threadIds = databaseRows(db.prepare("SELECT thread_id FROM projection_threads").all()).map((row) =>
    requiredStringColumn(row, "thread_id"),
  );
  const activityBoundary = db.prepare(
    `SELECT last_event_sequence FROM projection_thread_activities
     WHERE thread_id = ?
     ORDER BY last_event_sequence DESC
     LIMIT 1 OFFSET ?`,
  );
  const deleteOldActivities = db.prepare(
    `DELETE FROM projection_thread_activities
     WHERE thread_id = ? AND last_event_sequence < ? AND created_at < ?`,
  );
  const deleteAllOldActivities = db.prepare(
    `DELETE FROM projection_thread_activities
     WHERE thread_id = ? AND created_at < ?`,
  );
  let threadActivitiesRemoved = 0;
  for (const threadId of threadIds) {
    threadActivitiesRemoved += withTransaction(db, () => {
      if (maxActivities === 0) return Number(deleteAllOldActivities.run(threadId, cutoffIso).changes);
      const boundary = databaseRow(activityBoundary.get(threadId, maxActivities - 1));
      if (!boundary) return 0;
      const cutoffSequence = requiredNumberColumn(boundary, "last_event_sequence");
      return Number(deleteOldActivities.run(threadId, cutoffSequence, cutoffIso).changes);
    });
  }

  const channelIds = databaseRows(db.prepare("SELECT channel_id FROM projection_channels").all()).map((row) =>
    requiredStringColumn(row, "channel_id"),
  );
  const owners: Array<{ scope: "thread" | "channel"; ownerId: string }> = [
    ...threadIds.map((ownerId) => ({ scope: "thread" as const, ownerId })),
    ...channelIds.map((ownerId) => ({ scope: "channel" as const, ownerId })),
  ];
  const syncBoundary = db.prepare(
    `SELECT sequence FROM sync_message_changes
     WHERE scope = ? AND owner_id = ?
     ORDER BY sequence DESC
     LIMIT 1 OFFSET ?`,
  );
  const deleteOldTombstones = db.prepare(
    `DELETE FROM sync_message_changes
     WHERE scope = ? AND owner_id = ? AND sequence < ? AND deleted = 1`,
  );
  let syncTombstonesRemoved = 0;
  for (const owner of owners) {
    syncTombstonesRemoved += withTransaction(db, () => {
      const boundary = databaseRow(syncBoundary.get(owner.scope, owner.ownerId, maxTombstones));
      if (!boundary) return 0;
      const cutoffSequence = requiredNumberColumn(boundary, "sequence");
      return Number(deleteOldTombstones.run(owner.scope, owner.ownerId, cutoffSequence).changes);
    });
  }

  return {
    threadActivitiesRemoved,
    syncTombstonesRemoved,
  };
}
