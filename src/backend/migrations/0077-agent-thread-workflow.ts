import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord, isString } from "./runtime-values";

export const V77_AGENT_THREAD_WORKFLOW_INDEX_SQL = `
  CREATE UNIQUE INDEX IF NOT EXISTS agent_threads_workflow ON projection_agent_threads(agent_id, workflow_id)
    WHERE workflow_id IS NOT NULL;
`;

const V77_AGENT_THREAD_WORKFLOW_COLUMN_SQL = "workflow_id TEXT";

function addAgentThreadWorkflow(db: DatabaseSync): void {
  const existing = db
    .prepare("PRAGMA table_info(projection_agent_threads)")
    .all()
    .some((column) => isDynamicRecord(column) && isString(column.name) && column.name === "workflow_id");
  if (!existing) db.exec(`ALTER TABLE projection_agent_threads ADD COLUMN ${V77_AGENT_THREAD_WORKFLOW_COLUMN_SQL}`);
  db.exec(V77_AGENT_THREAD_WORKFLOW_INDEX_SQL);
}

export const migration: OpenBotMigration = {
  version: 77,
  name: "agent-thread-workflow",
  up: addAgentThreadWorkflow,
};
