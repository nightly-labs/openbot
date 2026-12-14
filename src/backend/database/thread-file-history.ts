import type { DatabaseSync } from "node:sqlite";
import { databaseRows, requiredStringColumn } from "./database-rows";
import { cachedStatement } from "./statement-cache";

export const THREAD_FILE_HISTORY_THREAD_LIMIT = 50;

export interface StoredThreadFileHistory {
  threadId: string;
  agentId: string;
  paths: string[];
  folders: string[];
}

export function saveThreadFileHistory(db: DatabaseSync, history: StoredThreadFileHistory, savedAt: string): void {
  cachedStatement(
    db,
    `INSERT INTO thread_file_history (thread_id, agent_id, paths_json, folders_json, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(thread_id) DO UPDATE SET
       agent_id = excluded.agent_id,
       paths_json = excluded.paths_json,
       folders_json = excluded.folders_json,
       updated_at = excluded.updated_at`,
  ).run(history.threadId, history.agentId, JSON.stringify(history.paths), JSON.stringify(history.folders), savedAt);
  cachedStatement(
    db,
    `DELETE FROM thread_file_history
     WHERE agent_id = ? AND thread_id NOT IN (
       SELECT thread_id FROM thread_file_history
       WHERE agent_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT ?
     )`,
  ).run(history.agentId, history.agentId, THREAD_FILE_HISTORY_THREAD_LIMIT);
}

export function agentThreadFileHistory(db: DatabaseSync, agentId: string): StoredThreadFileHistory[] {
  return databaseRows(
    cachedStatement(
      db,
      `SELECT thread_id, agent_id, paths_json, folders_json FROM thread_file_history
       WHERE agent_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT ?`,
    ).all(agentId, THREAD_FILE_HISTORY_THREAD_LIMIT),
  )
    .reverse()
    .map((row) => ({
      threadId: requiredStringColumn(row, "thread_id"),
      agentId: requiredStringColumn(row, "agent_id"),
      paths: storedPaths(requiredStringColumn(row, "paths_json")),
      folders: storedPaths(requiredStringColumn(row, "folders_json")),
    }));
}

export function deleteThreadFileHistory(db: DatabaseSync, threadId: string): void {
  cachedStatement(db, "DELETE FROM thread_file_history WHERE thread_id = ?").run(threadId);
}

export function deleteAgentFileHistory(db: DatabaseSync, agentId: string): void {
  cachedStatement(db, "DELETE FROM thread_file_history WHERE agent_id = ?").run(agentId);
}

function storedPaths(json: string): string[] {
  try {
    return stringItems(JSON.parse(json));
  } catch {
    return [];
  }
}

function stringItems(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}
