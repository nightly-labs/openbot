import type { DatabaseSync } from "node:sqlite";
import { V78_THREAD_FILE_HISTORY_SQL } from "./0078-thread-file-history";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord, isString } from "./runtime-values";

const V80_AGENT_THREAD_MODEL_COLUMN_SQL = "model_json TEXT";

function addAgentThreadModel(db: DatabaseSync): void {
  const existing = db
    .prepare("PRAGMA table_info(projection_agent_threads)")
    .all()
    .some((column) => isDynamicRecord(column) && isString(column.name) && column.name === "model_json");
  // The preview build used version 78 for model_json instead of file history.
  if (existing) db.exec(V78_THREAD_FILE_HISTORY_SQL);
  else db.exec(`ALTER TABLE projection_agent_threads ADD COLUMN ${V80_AGENT_THREAD_MODEL_COLUMN_SQL}`);
}

export const migration: OpenBotMigration = {
  version: 80,
  name: "agent-thread-model",
  up: addAgentThreadModel,
};
