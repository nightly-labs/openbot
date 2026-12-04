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

type RetentionTask =
  | { kind: "activities"; threadId: string }
  | { kind: "tombstones"; scope: "thread" | "channel"; ownerId: string };

interface RetentionPass {
  cutoffIso: string;
  tasks: RetentionTask[];
  next: number;
}

const RETENTION_MS = 30 * 24 * 60 * 60_000;
const MAX_ACTIVITIES_PER_THREAD = 500;
const MAX_SYNC_TOMBSTONES_PER_OWNER = 1_001;
const DELETE_BATCH_ROWS = 500;
const STEP_MILLISECONDS = 25;

export class RetentionPruner {
  readonly #core: DatabaseCore;
  #pass: RetentionPass | null = null;

  constructor(core: DatabaseCore) {
    this.#core = core;
  }

  pruneAll(): RetentionPruneResult {
    const result: RetentionPruneResult = { threadActivitiesRemoved: 0, syncTombstonesRemoved: 0 };
    for (;;) {
      const step = this.step();
      result.threadActivitiesRemoved += step.threadActivitiesRemoved;
      result.syncTombstonesRemoved += step.syncTombstonesRemoved;
      if (step.done) return result;
    }
  }

  step(): RetentionPruneStep {
    const core = this.#core;
    const pass = this.#pass ?? startPass(core);
    this.#pass = pass;
    const started = performance.now();
    const result: RetentionPruneStep = { done: false, threadActivitiesRemoved: 0, syncTombstonesRemoved: 0 };
    try {
      while (pass.next < pass.tasks.length && performance.now() - started < STEP_MILLISECONDS) {
        const task = pass.tasks[pass.next];
        if (!task) break;
        const removed = withTransaction(core.connection, () => deleteBatch(core, task, pass.cutoffIso));
        if (task.kind === "activities") result.threadActivitiesRemoved += removed;
        else result.syncTombstonesRemoved += removed;
        if (removed < DELETE_BATCH_ROWS) pass.next += 1;
      }
    } catch (error) {
      this.#pass = null;
      throw error;
    }
    if (pass.next >= pass.tasks.length) {
      this.#pass = null;
      result.done = true;
    }
    return result;
  }
}

function startPass(core: DatabaseCore): RetentionPass {
  const threadIds = databaseRows(core.statement("SELECT thread_id FROM projection_threads").all()).map((row) =>
    requiredStringColumn(row, "thread_id"),
  );
  const channelIds = databaseRows(core.statement("SELECT channel_id FROM projection_channels").all()).map((row) =>
    requiredStringColumn(row, "channel_id"),
  );
  return {
    cutoffIso: new Date(Date.now() - RETENTION_MS).toISOString(),
    tasks: [
      ...threadIds.map((threadId): RetentionTask => ({ kind: "activities", threadId })),
      ...threadIds.map((ownerId): RetentionTask => ({ kind: "tombstones", scope: "thread", ownerId })),
      ...channelIds.map((ownerId): RetentionTask => ({ kind: "tombstones", scope: "channel", ownerId })),
    ],
    next: 0,
  };
}

function deleteBatch(core: DatabaseCore, task: RetentionTask, cutoffIso: string): number {
  if (task.kind === "activities") {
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
    if (!boundary) return 0;
    const cutoffSequence = requiredNumberColumn(boundary, "last_event_sequence");
    return Number(
      core
        .statement(
          `DELETE FROM projection_thread_activities WHERE rowid IN (
             SELECT rowid FROM projection_thread_activities
             WHERE thread_id = ? AND last_event_sequence < ? AND created_at < ?
             LIMIT ?
           )`,
        )
        .run(task.threadId, cutoffSequence, cutoffIso, DELETE_BATCH_ROWS).changes,
    );
  }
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
  if (!boundary) return 0;
  const cutoffSequence = requiredNumberColumn(boundary, "sequence");
  return Number(
    core
      .statement(
        `DELETE FROM sync_message_changes WHERE rowid IN (
           SELECT rowid FROM sync_message_changes
           WHERE scope = ? AND owner_id = ? AND sequence < ? AND deleted = 1
           LIMIT ?
         )`,
      )
      .run(task.scope, task.ownerId, cutoffSequence, DELETE_BATCH_ROWS).changes,
  );
}
