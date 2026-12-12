import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord, isString } from "./runtime-values";

const V78_AGENT_THREAD_MODEL_COLUMN_SQL = "model_json TEXT";

function addAgentThreadModel(db: DatabaseSync): void {
  const existing = db
    .prepare("PRAGMA table_info(projection_agent_threads)")
    .all()
    .some((column) => isDynamicRecord(column) && isString(column.name) && column.name === "model_json");
  if (!existing) db.exec(`ALTER TABLE projection_agent_threads ADD COLUMN ${V78_AGENT_THREAD_MODEL_COLUMN_SQL}`);
}

export const migration: OpenBotMigration = {
  version: 78,
  name: "agent-thread-model",
  up: addAgentThreadModel,
};
