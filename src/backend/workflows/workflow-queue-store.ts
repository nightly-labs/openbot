import type { WorkflowQueuedEvent } from "@openbot/contracts/ipc";
import { type DynamicRecord, isOneOf } from "@openbot/contracts/runtime-values";
import { databaseRow, databaseRows, requiredNumberColumn, requiredStringColumn } from "../database/database-rows";
import type { OpenBotDatabase } from "../openbot-database";

export const QUEUED_TRIGGER_SOURCES = ["webhook", "discord", "telegram", "slack", "email", "schedule"] as const;
export type QueuedTriggerSource = (typeof QUEUED_TRIGGER_SOURCES)[number];

export interface StoredQueuedEvent extends WorkflowQueuedEvent {
  workflowId: string;
  source: QueuedTriggerSource;
  dedupKey: string;
  payload: string;
}

export interface NewQueuedEvent {
  workflowId: string;
  nodeId: string;
  source: QueuedTriggerSource;
  dedupKey: string;
  item: string;
  payload: string;
}

const MAX_ITEM_LENGTH = 200;

function trimItem(text: string): string {
  const flat = text.replace(/\s+/gu, " ").trim();
  if (!flat) return "Trigger event";
  return flat.length <= MAX_ITEM_LENGTH ? flat : `${flat.slice(0, MAX_ITEM_LENGTH - 1)}…`;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/gu, (match) => `\\${match}`);
}

function toQueued(row: DynamicRecord): StoredQueuedEvent {
  const rawSource = requiredStringColumn(row, "source");
  if (!isOneOf(QUEUED_TRIGGER_SOURCES, rawSource)) throw new Error(`Unknown queued workflow source: ${rawSource}`);
  return {
    id: requiredStringColumn(row, "queue_id"),
    workflowId: requiredStringColumn(row, "workflow_id"),
    nodeId: requiredStringColumn(row, "node_id"),
    source: rawSource,
    dedupKey: requiredStringColumn(row, "dedup_key"),
    item: requiredStringColumn(row, "item"),
    payload: requiredStringColumn(row, "payload"),
    receivedAt: requiredStringColumn(row, "received_at"),
  };
}

export function publicQueuedEvent(entry: StoredQueuedEvent): WorkflowQueuedEvent {
  return {
    id: entry.id,
    nodeId: entry.nodeId,
    source: entry.source,
    item: entry.item,
    receivedAt: entry.receivedAt,
  };
}

export class WorkflowQueueStore {
  readonly #database: OpenBotDatabase;
  readonly #createId: () => string;

  constructor(options: { database: OpenBotDatabase; createId?: () => string }) {
    this.#database = options.database;
    this.#createId = options.createId ?? (() => crypto.randomUUID());
  }

  enqueue(input: NewQueuedEvent, now = new Date()): { queued: boolean; entry: StoredQueuedEvent | null } {
    const db = this.#database.connection;
    const id = this.#createId();
    const receivedAt = now.toISOString();
    const item = trimItem(input.item);
    const result = db
      .prepare(
        `INSERT OR IGNORE INTO workflow_trigger_queue (
           queue_id, workflow_id, node_id, source, dedup_key, item, payload, received_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, input.workflowId, input.nodeId, input.source, input.dedupKey, item, input.payload, receivedAt);
    if (Number(result.changes) === 0) return { queued: false, entry: null };
    return {
      queued: true,
      entry: {
        id,
        workflowId: input.workflowId,
        nodeId: input.nodeId,
        source: input.source,
        dedupKey: input.dedupKey,
        item,
        payload: input.payload,
        receivedAt,
      },
    };
  }

  count(workflowId: string): number {
    const row = databaseRow(
      this.#database.connection
        .prepare("SELECT COUNT(*) AS total FROM workflow_trigger_queue WHERE workflow_id = ?")
        .get(workflowId),
    );
    return row ? requiredNumberColumn(row, "total") : 0;
  }

  list(
    workflowId: string,
    options: { limit: number; offset?: number; query?: string },
  ): {
    items: StoredQueuedEvent[];
    total: number;
  } {
    const db = this.#database.connection;
    const limit = Math.max(1, Math.min(100, options.limit));
    const offset = Math.max(0, options.offset ?? 0);
    const query = options.query?.trim();
    if (query) {
      const pattern = `%${escapeLike(query.toLowerCase())}%`;
      const countRow = databaseRow(
        db
          .prepare(
            `SELECT COUNT(*) AS total FROM workflow_trigger_queue
             WHERE workflow_id = ? AND (LOWER(item) LIKE ? ESCAPE '\\' OR LOWER(source) LIKE ? ESCAPE '\\')`,
          )
          .get(workflowId, pattern, pattern),
      );
      const rows = databaseRows(
        db
          .prepare(
            `SELECT queue_id, workflow_id, node_id, source, dedup_key, item, payload, received_at
             FROM workflow_trigger_queue
             WHERE workflow_id = ? AND (LOWER(item) LIKE ? ESCAPE '\\' OR LOWER(source) LIKE ? ESCAPE '\\')
             ORDER BY received_at ASC, rowid ASC LIMIT ? OFFSET ?`,
          )
          .all(workflowId, pattern, pattern, limit, offset),
      );
      return { items: rows.map(toQueued), total: countRow ? requiredNumberColumn(countRow, "total") : 0 };
    }
    const rows = databaseRows(
      db
        .prepare(
          `SELECT queue_id, workflow_id, node_id, source, dedup_key, item, payload, received_at
           FROM workflow_trigger_queue
           WHERE workflow_id = ?
           ORDER BY received_at ASC, rowid ASC LIMIT ? OFFSET ?`,
        )
        .all(workflowId, limit, offset),
    );
    return { items: rows.map(toQueued), total: this.count(workflowId) };
  }

  peekNext(workflowId: string, limit: number): StoredQueuedEvent[] {
    if (limit <= 0) return [];
    return databaseRows(
      this.#database.connection
        .prepare(
          `SELECT queue_id, workflow_id, node_id, source, dedup_key, item, payload, received_at
           FROM workflow_trigger_queue
           WHERE workflow_id = ?
           ORDER BY received_at ASC, rowid ASC LIMIT ?`,
        )
        .all(workflowId, limit),
    ).map(toQueued);
  }

  get(workflowId: string, queueId: string): StoredQueuedEvent | null {
    const row = databaseRow(
      this.#database.connection
        .prepare(
          `SELECT queue_id, workflow_id, node_id, source, dedup_key, item, payload, received_at
           FROM workflow_trigger_queue
           WHERE workflow_id = ? AND queue_id = ?`,
        )
        .get(workflowId, queueId),
    );
    return row ? toQueued(row) : null;
  }

  remove(workflowId: string, queueId: string): boolean {
    const result = this.#database.connection
      .prepare("DELETE FROM workflow_trigger_queue WHERE workflow_id = ? AND queue_id = ?")
      .run(workflowId, queueId);
    return Number(result.changes) > 0;
  }

  clear(workflowId: string): number {
    const result = this.#database.connection
      .prepare("DELETE FROM workflow_trigger_queue WHERE workflow_id = ?")
      .run(workflowId);
    return Number(result.changes);
  }

  workflowsWithWaiting(): string[] {
    return databaseRows(
      this.#database.connection.prepare("SELECT DISTINCT workflow_id FROM workflow_trigger_queue").all(),
    ).map((row) => requiredStringColumn(row, "workflow_id"));
  }
}
