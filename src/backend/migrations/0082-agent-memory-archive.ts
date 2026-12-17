import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

export const V82_AGENT_MEMORY_ARCHIVE_COLUMNS = ["archived_at TEXT", "last_used_at TEXT"] as const;

function addAgentMemoryArchive(db: DatabaseSync): void {
  const existing = new Set(
    db
      .prepare("PRAGMA table_info(projection_agent_memories)")
      .all()
      .flatMap((column) => (isDynamicRecord(column) && typeof column.name === "string" ? [column.name] : [])),
  );
  for (const column of V82_AGENT_MEMORY_ARCHIVE_COLUMNS) {
    const name = column.split(" ")[0] ?? "";
    if (!existing.has(name)) db.exec(`ALTER TABLE projection_agent_memories ADD COLUMN ${column}`);
  }
}

export const migration: OpenBotMigration = {
  version: 82,
  name: "agent-memory-archive",
  up: addAgentMemoryArchive,
};
