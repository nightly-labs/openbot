import type { DatabaseSync } from "node:sqlite";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { V79_WORKFLOW_RUN_SOURCE_SQL } from "./0079-email-workflows";
import type { OpenBotMigration } from "./migration";

export const RESTORE_THREAD_FILE_HISTORY_SQL = `
  CREATE TABLE IF NOT EXISTS thread_file_history (
    thread_id TEXT PRIMARY KEY,
    agent_id TEXT NOT NULL,
    paths_json TEXT NOT NULL,
    folders_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS thread_file_history_agent ON thread_file_history(agent_id);
`;

const EMAIL_WORKFLOW_RUNS_SQL = `
  CREATE TABLE workflow_runs_v81 (
    run_id TEXT PRIMARY KEY,
    workflow_id TEXT NOT NULL REFERENCES workflows(workflow_id) ON DELETE CASCADE,
    number INTEGER NOT NULL CHECK(number >= 1),
    trigger_node_id TEXT,
    from_node_id TEXT,
    ${V79_WORKFLOW_RUN_SOURCE_SQL}
    scheduled_for TEXT,
    idempotency_key TEXT NOT NULL,
    graph_revision INTEGER NOT NULL CHECK(graph_revision >= 0),
    graph_json TEXT NOT NULL CHECK(json_valid(graph_json)),
    payload TEXT,
    status TEXT NOT NULL CHECK(status IN ('running', 'approval', 'stopping', 'done', 'failed', 'stopped')),
    error TEXT,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    updated_at TEXT NOT NULL,
    UNIQUE(workflow_id, number),
    UNIQUE(workflow_id, idempotency_key)
  );
  INSERT INTO workflow_runs_v81 (
    run_id, workflow_id, number, trigger_node_id, from_node_id, source, scheduled_for, idempotency_key,
    graph_revision, graph_json, payload, status, error, started_at, ended_at, updated_at
  ) SELECT
    run_id, workflow_id, number, trigger_node_id, from_node_id, source, scheduled_for, idempotency_key,
    graph_revision, graph_json, payload, status, error, started_at, ended_at, updated_at
  FROM workflow_runs;
  DROP TABLE workflow_runs;
  ALTER TABLE workflow_runs_v81 RENAME TO workflow_runs;
  CREATE INDEX IF NOT EXISTS workflow_runs_recent ON workflow_runs(workflow_id, started_at DESC, run_id);
  CREATE INDEX IF NOT EXISTS workflow_runs_open
    ON workflow_runs(status) WHERE status IN ('running', 'approval', 'stopping');
`;

function hasEmailWorkflows(db: DatabaseSync): boolean {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'workflow_runs'").get();
  if (!isDynamicRecord(row)) return true;
  return typeof row.sql === "string" && row.sql.includes("'email'");
}

export const migration: OpenBotMigration = {
  version: 81,
  name: "repair-schema-history",
  disableForeignKeys: true,
  up: (db) => {
    db.exec(RESTORE_THREAD_FILE_HISTORY_SQL);
    if (!hasEmailWorkflows(db)) db.exec(EMAIL_WORKFLOW_RUNS_SQL);
  },
};
