import type { DatabaseCore } from "./database-core";
import { withTransaction } from "./sqlite-transaction";

export interface RetentionPruneOptions {
  nowMs?: number;
  retentionMs?: number;
  maxRoutineRunsPerRoutine?: number;
  maxWorkflowRunsPerWorkflow?: number;
  maxActivitiesPerThread?: number;
  maxSyncTombstonesPerOwner?: number;
}

export interface RetentionPruneResult {
  routineRunsRemoved: number;
  workflowRunsRemoved: number;
  threadActivitiesRemoved: number;
  syncTombstonesRemoved: number;
}

export const DEFAULT_RETENTION_MS = 30 * 24 * 60 * 60_000;
export const DEFAULT_MAX_ROUTINE_RUNS_PER_ROUTINE = 100;
export const DEFAULT_MAX_WORKFLOW_RUNS_PER_WORKFLOW = 100;
export const DEFAULT_MAX_ACTIVITIES_PER_THREAD = 500;
export const MIN_SYNC_TOMBSTONES_PER_OWNER = 1_001;
export const DEFAULT_MAX_SYNC_TOMBSTONES_PER_OWNER = 1_001;

export function pruneDatabaseRetention(core: DatabaseCore, options: RetentionPruneOptions = {}): RetentionPruneResult {
  const nowMs = options.nowMs ?? Date.now();
  const retentionMs = options.retentionMs ?? DEFAULT_RETENTION_MS;
  const maxRoutineRuns = Math.max(0, options.maxRoutineRunsPerRoutine ?? DEFAULT_MAX_ROUTINE_RUNS_PER_ROUTINE);
  const maxWorkflowRuns = Math.max(0, options.maxWorkflowRunsPerWorkflow ?? DEFAULT_MAX_WORKFLOW_RUNS_PER_WORKFLOW);
  const maxActivities = Math.max(0, options.maxActivitiesPerThread ?? DEFAULT_MAX_ACTIVITIES_PER_THREAD);
  const maxTombstones = Math.max(
    MIN_SYNC_TOMBSTONES_PER_OWNER,
    options.maxSyncTombstonesPerOwner ?? DEFAULT_MAX_SYNC_TOMBSTONES_PER_OWNER,
  );
  const cutoffIso = new Date(nowMs - retentionMs).toISOString();

  return withTransaction(core.connection, () => {
    const db = core.connection;
    const routineRunsRemoved = Number(
      db
        .prepare(
          `WITH ranked AS (
             SELECT run_id, updated_at,
                    ROW_NUMBER() OVER (PARTITION BY routine_id ORDER BY updated_at DESC, rowid DESC) AS rank
             FROM projection_routine_runs
             WHERE status IN ('succeeded', 'failed', 'interrupted', 'cancelled')
           )
           DELETE FROM projection_routine_runs
           WHERE run_id IN (
             SELECT run_id FROM ranked WHERE updated_at < ? AND rank > ?
           )`,
        )
        .run(cutoffIso, maxRoutineRuns).changes,
    );
    const workflowRunsRemoved = Number(
      db
        .prepare(
          `WITH ranked AS (
             SELECT run_id, COALESCE(ended_at, updated_at) AS finished_at,
                    ROW_NUMBER() OVER (PARTITION BY workflow_id ORDER BY COALESCE(ended_at, updated_at) DESC, rowid DESC) AS rank
             FROM workflow_runs
             WHERE status IN ('done', 'failed', 'stopped')
           )
           DELETE FROM workflow_runs
           WHERE run_id IN (
             SELECT run_id FROM ranked WHERE finished_at < ? AND rank > ?
           )`,
        )
        .run(cutoffIso, maxWorkflowRuns).changes,
    );
    const threadActivitiesRemoved = Number(
      db
        .prepare(
          `WITH ranked AS (
             SELECT activity_id, created_at,
                    ROW_NUMBER() OVER (PARTITION BY thread_id ORDER BY created_at DESC, rowid DESC) AS rank
             FROM projection_thread_activities
           )
           DELETE FROM projection_thread_activities
           WHERE activity_id IN (
             SELECT activity_id FROM ranked WHERE created_at < ? AND rank > ?
           )`,
        )
        .run(cutoffIso, maxActivities).changes,
    );
    const syncTombstonesRemoved = Number(
      db
        .prepare(
          `WITH ranked AS (
             SELECT sequence,
                    ROW_NUMBER() OVER (PARTITION BY scope, owner_id ORDER BY sequence DESC) AS rank
             FROM sync_message_changes
             WHERE deleted = 1
           )
           DELETE FROM sync_message_changes
           WHERE sequence IN (
             SELECT sequence FROM ranked WHERE rank > ?
           )`,
        )
        .run(maxTombstones).changes,
    );
    return {
      routineRunsRemoved,
      workflowRunsRemoved,
      threadActivitiesRemoved,
      syncTombstonesRemoved,
    };
  });
}
