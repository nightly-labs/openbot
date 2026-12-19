import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

export const V87_AGENT_ROUTINE_END_COLUMNS_SQL = [
  ["ends_at", "ends_at TEXT"],
  ["ended_at", "ended_at TEXT"],
  ["end_reason", "end_reason TEXT CHECK(end_reason IN ('done', 'cutoff'))"],
] as const;

function addAgentRoutineEndColumns(db: DatabaseSync): void {
  const columns = db.prepare("PRAGMA table_info(projection_agent_routines)").all();
  for (const [name, definition] of V87_AGENT_ROUTINE_END_COLUMNS_SQL) {
    if (columns.some((existing) => isDynamicRecord(existing) && existing.name === name)) continue;
    db.exec(`ALTER TABLE projection_agent_routines ADD COLUMN ${definition}`);
  }
}

export const migration: OpenBotMigration = {
  version: 87,
  name: "agent-routine-end-time",
  up: addAgentRoutineEndColumns,
};
