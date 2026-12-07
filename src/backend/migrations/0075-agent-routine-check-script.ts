import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

export const V75_AGENT_ROUTINE_CHECK_SCRIPT_COLUMN_SQL = "check_script TEXT";

function addAgentRoutineCheckScript(db: DatabaseSync): void {
  const columns = db.prepare("PRAGMA table_info(projection_agent_routines)").all();
  if (columns.some((existing) => isDynamicRecord(existing) && existing.name === "check_script")) return;
  db.exec(`ALTER TABLE projection_agent_routines ADD COLUMN ${V75_AGENT_ROUTINE_CHECK_SCRIPT_COLUMN_SQL}`);
}

export const migration: OpenBotMigration = {
  version: 75,
  name: "agent-routine-check-script",
  up: addAgentRoutineCheckScript,
};
