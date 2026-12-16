import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord, isString } from "./runtime-values";

export const V80_WORKFLOW_CONCURRENCY_MODE_COLUMN_SQL =
  "concurrency_mode TEXT NOT NULL DEFAULT 'skip' CHECK(concurrency_mode IN ('skip', 'queue', 'parallel'))";

export const V80_WORKFLOW_CONCURRENCY_LIMIT_COLUMN_SQL =
  "concurrency_limit INTEGER NOT NULL DEFAULT 3 CHECK(concurrency_limit >= 2 AND concurrency_limit <= 10)";

const V80_WORKFLOW_TRIGGER_QUEUE_SQL = `
  CREATE TABLE IF NOT EXISTS workflow_trigger_queue (
    queue_id TEXT PRIMARY KEY,
    workflow_id TEXT NOT NULL REFERENCES workflows(workflow_id) ON DELETE CASCADE,
    node_id TEXT NOT NULL,
    source TEXT NOT NULL CHECK(source IN ('webhook', 'discord', 'telegram', 'slack', 'email', 'schedule')),
    dedup_key TEXT NOT NULL,
    item TEXT NOT NULL,
    payload TEXT NOT NULL,
    received_at TEXT NOT NULL,
    UNIQUE(workflow_id, node_id, dedup_key)
  );
  CREATE INDEX IF NOT EXISTS workflow_trigger_queue_order
    ON workflow_trigger_queue(workflow_id, received_at ASC, queue_id ASC);
`;

function columnNames(db: DatabaseSync, table: string): Set<string> {
  return new Set(
    db
      .prepare(`PRAGMA table_info(${table})`)
      .all()
      .flatMap((column) => (isDynamicRecord(column) && isString(column.name) ? [column.name] : [])),
  );
}

function addWorkflowConcurrency(db: DatabaseSync): void {
  const columns = columnNames(db, "workflows");
  if (!columns.has("concurrency_mode")) {
    db.exec(`ALTER TABLE workflows ADD COLUMN ${V80_WORKFLOW_CONCURRENCY_MODE_COLUMN_SQL}`);
  }
  if (!columns.has("concurrency_limit")) {
    db.exec(`ALTER TABLE workflows ADD COLUMN ${V80_WORKFLOW_CONCURRENCY_LIMIT_COLUMN_SQL}`);
  }
  db.exec(V80_WORKFLOW_TRIGGER_QUEUE_SQL);
}

export const migration: OpenBotMigration = {
  version: 80,
  name: "workflow-concurrency",
  up: addWorkflowConcurrency,
};
