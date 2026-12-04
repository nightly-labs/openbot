import type { DatabaseCore } from "./database-core";
import { databaseRow, databaseRows, requiredNumberColumn, requiredStringColumn } from "./database-rows";
import { withTransaction } from "./sqlite-transaction";

export interface RetentionPruneResult {
  threadActivitiesRemoved: number;
  syncTombstonesRemoved: number;
}

export interface RetentionPruneStep extends RetentionPruneResult {
  done: boolean;
}

interface ActivityTask {
  kind: "activities";
  threadId: string;
  afterSequence: number;
  afterRowId: number;
}

interface TombstoneTask {
  kind: "tombstones";
  scope: "thread" | "channel";
  ownerId: string;
  afterSequence: number;
}

type RetentionTask = ActivityTask | TombstoneTask;

interface BatchResult {
  scanned: number;
  removed: number;
}

const RETENTION_MS = 30 * 24 * 60 * 60_000;
const MAX_ACTIVITIES_PER_THREAD = 500;
const MAX_SYNC_TOMBSTONES_PER_OWNER = 1_001;
const SCAN_BATCH_ROWS = 500;
const STEP_MILLISECONDS = 25;
const BEFORE_FIRST_ROW = Number.MIN_SAFE_INTEGER;

export class RetentionPrune {
  readonly #core: DatabaseCore;
  readonly #cutoffIso: string;
  readonly #tasks: RetentionTask[];
  #next = 0;

  constructor(core: DatabaseCore) {
    this.#core = core;
    this.#cutoffIso = new Date(Date.now() - RETENTION_MS).toISOString();
    this.#tasks = retentionTasks(core);
  }

  step(): RetentionPruneStep {
    const core = this.#core;
    const started = performance.now();
    const result: RetentionPruneStep = { done: false, threadActivitiesRemoved: 0, syncTombstonesRemoved: 0 };
    while (this.#next < this.#tasks.length && performance.now() - started < STEP_MILLISECONDS) {
      const task = this.#tasks[this.#next];
      if (!task) break;
      const batch = withTransaction(core.connection, () =>
        task.kind === "activities" ? pruneActivities(core, task, this.#cutoffIso) : pruneTombstones(core, task),
      );
      if (task.kind === "activities") result.threadActivitiesRemoved += batch.removed;
      else result.syncTombstonesRemoved += batch.removed;
      if (batch.scanned < SCAN_BATCH_ROWS) this.#next += 1;
    }
    result.done = this.#next >= this.#tasks.length;
    return result;
  }

  runToEnd(): RetentionPruneResult {
    const result: RetentionPruneResult = { threadActivitiesRemoved: 0, syncTombstonesRemoved: 0 };
    for (;;) {
      const step = this.step();
      result.threadActivitiesRemoved += step.threadActivitiesRemoved;
      result.syncTombstonesRemoved += step.syncTombstonesRemoved;
      if (step.done) return result;
    }
  }
}

function retentionTasks(core: DatabaseCore): RetentionTask[] {
  const threadIds = databaseRows(core.statement("SELECT thread_id FROM projection_threads").all()).map((row) =>
    requiredStringColumn(row, "thread_id"),
  );
  const channelIds = databaseRows(core.statement("SELECT channel_id FROM projection_channels").all()).map((row) =>
    requiredStringColumn(row, "channel_id"),
  );
  return [
    ...threadIds.map(
      (threadId): RetentionTask => ({
        kind: "activities",
        threadId,
        afterSequence: BEFORE_FIRST_ROW,
        afterRowId: BEFORE_FIRST_ROW,
      }),
    ),
    ...threadIds.map(
      (ownerId): RetentionTask => ({ kind: "tombstones", scope: "thread", ownerId, afterSequence: BEFORE_FIRST_ROW }),
    ),
    ...channelIds.map(
      (ownerId): RetentionTask => ({ kind: "tombstones", scope: "channel", ownerId, afterSequence: BEFORE_FIRST_ROW }),
    ),
  ];
}

function pruneActivities(core: DatabaseCore, task: ActivityTask, cutoffIso: string): BatchResult {
  const boundary = databaseRow(
    core
      .statement(
        `SELECT last_event_sequence FROM projection_thread_activities
         WHERE thread_id = ?
         ORDER BY last_event_sequence DESC
         LIMIT 1 OFFSET ?`,
      )
      .get(task.threadId, MAX_ACTIVITIES_PER_THREAD - 1),
  );
  if (!boundary) return { scanned: 0, removed: 0 };
  const rows = databaseRows(
    core
      .statement(
        `SELECT rowid, last_event_sequence, created_at FROM projection_thread_activities
         WHERE thread_id = ? AND last_event_sequence < ? AND (last_event_sequence, rowid) > (?, ?)
         ORDER BY last_event_sequence, rowid
         LIMIT ?`,
      )
      .all(
        task.threadId,
        requiredNumberColumn(boundary, "last_event_sequence"),
        task.afterSequence,
        task.afterRowId,
        SCAN_BATCH_ROWS,
      ),
  );
  const remove = core.statement("DELETE FROM projection_thread_activities WHERE rowid = ?");
  let removed = 0;
  for (const row of rows) {
    task.afterSequence = requiredNumberColumn(row, "last_event_sequence");
    task.afterRowId = requiredNumberColumn(row, "rowid");
    if (requiredStringColumn(row, "created_at") < cutoffIso) removed += Number(remove.run(task.afterRowId).changes);
  }
  return { scanned: rows.length, removed };
}

function pruneTombstones(core: DatabaseCore, task: TombstoneTask): BatchResult {
  const boundary = databaseRow(
    core
      .statement(
        `SELECT sequence FROM sync_message_changes
         WHERE scope = ? AND owner_id = ?
         ORDER BY sequence DESC
         LIMIT 1 OFFSET ?`,
      )
      .get(task.scope, task.ownerId, MAX_SYNC_TOMBSTONES_PER_OWNER),
  );
  if (!boundary) return { scanned: 0, removed: 0 };
  const rows = databaseRows(
    core
      .statement(
        `SELECT sequence, deleted FROM sync_message_changes
         WHERE scope = ? AND owner_id = ? AND sequence > ? AND sequence < ?
         ORDER BY sequence
         LIMIT ?`,
      )
      .all(task.scope, task.ownerId, task.afterSequence, requiredNumberColumn(boundary, "sequence"), SCAN_BATCH_ROWS),
  );
  const remove = core.statement("DELETE FROM sync_message_changes WHERE sequence = ?");
  let removed = 0;
  for (const row of rows) {
    task.afterSequence = requiredNumberColumn(row, "sequence");
    if (requiredNumberColumn(row, "deleted") === 1) removed += Number(remove.run(task.afterSequence).changes);
  }
  return { scanned: rows.length, removed };
}
