import type { DatabaseSync } from "node:sqlite";
import { databaseRow, databaseRows, requiredNumberColumn, requiredStringColumn } from "./database-rows";

export interface StorageThread {
  threadId: string;
  agentId: string;
  title: string;
}

export interface StorageThreadSize {
  messageCount: number;
  bytes: number;
}

export interface StoragePlacement {
  attachmentId: string;
  threadId: string;
  messageId: string;
  createdAt: string;
}

const STORAGE_PLACEMENT_PAGE = 500;
const STORAGE_THREAD_SIZE_PAGE = 500;

export function storageThreads(db: DatabaseSync, agentId?: string, threadId?: string): StorageThread[] {
  const agentFilter = agentId === undefined ? "" : "AND agent_id = ?";
  const threadFilter = threadId === undefined ? "" : "AND thread_id = ?";
  const statement = db.prepare(
    `SELECT thread_id, agent_id, title FROM projection_threads
     WHERE thread_id NOT IN (SELECT thread_id FROM projection_channel_contexts) ${agentFilter} ${threadFilter}
     ORDER BY thread_id`,
  );
  return databaseRows(statement.all(...[agentId, threadId].filter((value) => value !== undefined))).map((row) => ({
    threadId: requiredStringColumn(row, "thread_id"),
    agentId: requiredStringColumn(row, "agent_id"),
    title: requiredStringColumn(row, "title"),
  }));
}

export function storageThreadSizePage(
  db: DatabaseSync,
  threadId: string,
  afterId: string | null,
  limit = STORAGE_THREAD_SIZE_PAGE,
): StorageThreadSize & { nextId: string | null } {
  const after = afterId === null ? "" : "AND message_id > ?";
  const row = databaseRow(
    db
      .prepare(
        `SELECT COUNT(*) AS message_count, COALESCE(SUM(bytes), 0) AS bytes, MAX(message_id) AS last_id
         FROM (
           SELECT message_id, octet_length(message_json) AS bytes FROM projection_thread_messages
           WHERE thread_id = ? ${after}
           ORDER BY message_id LIMIT ?
         )`,
      )
      .get(...[threadId, afterId, limit].filter((value) => value !== null)),
  );
  const messageCount = row ? requiredNumberColumn(row, "message_count") : 0;
  const bytes = row ? requiredNumberColumn(row, "bytes") : 0;
  const nextId = row && messageCount >= limit ? requiredStringColumn(row, "last_id") : null;
  return { messageCount, bytes, nextId };
}

export function storagePlacementPage(
  db: DatabaseSync,
  afterId: string,
  threadId?: string,
  limit = STORAGE_PLACEMENT_PAGE,
): { placements: StoragePlacement[]; nextId: string | null } {
  const upperBound = threadId === undefined ? [] : [`${threadId};`];
  const rows = databaseRows(
    db
      .prepare(
        `SELECT attachment_id, owner_id, created_at FROM projection_attachments
         WHERE owner_kind = 'thread-message' AND attachment_id > ? ${threadId === undefined ? "" : "AND attachment_id < ?"}
         ORDER BY attachment_id LIMIT ?`,
      )
      .all(afterId, ...upperBound, limit),
  );
  const placements: StoragePlacement[] = [];
  for (const row of rows) {
    const rowId = requiredStringColumn(row, "attachment_id");
    const ownerId = requiredStringColumn(row, "owner_id");
    const separator = ownerId.indexOf(":");
    if (separator <= 0 || !rowId.startsWith(`${ownerId}:`)) continue;
    const attachmentId = rowId.slice(ownerId.length + 1);
    const messageId = ownerId.slice(separator + 1);
    if (!attachmentId || !messageId) continue;
    placements.push({
      attachmentId,
      threadId: ownerId.slice(0, separator),
      messageId,
      createdAt: requiredStringColumn(row, "created_at"),
    });
  }
  const last = rows.at(-1);
  return { placements, nextId: rows.length < limit || !last ? null : requiredStringColumn(last, "attachment_id") };
}
