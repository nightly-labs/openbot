import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord } from "./runtime-values";

export const V85_AGENT_MEMORY_ARCHIVE_COLUMNS = ["archived_at TEXT", "last_used_at TEXT"] as const;

const V85_AGENT_MEMORY_UPDATE_TRIGGER_SQL = `
  DROP TRIGGER IF EXISTS agent_memory_update;
  CREATE TRIGGER agent_memory_update AFTER UPDATE OF text, origin, site, updated_at ON projection_agent_memories BEGIN
    INSERT INTO agent_memory_search(agent_memory_search, rowid, text) VALUES ('delete', old.rowid, old.text);
    INSERT INTO agent_memory_search(rowid, text) VALUES (new.rowid, new.text);
    UPDATE agent_memory_selections SET revision = revision + 1 WHERE memory_id = new.memory_id;
  END;
`;

function addAgentMemoryArchive(db: DatabaseSync): void {
  const existing = new Set(
    db
      .prepare("PRAGMA table_info(projection_agent_memories)")
      .all()
      .flatMap((column) => (isDynamicRecord(column) && typeof column.name === "string" ? [column.name] : [])),
  );
  for (const column of V85_AGENT_MEMORY_ARCHIVE_COLUMNS) {
    const name = column.split(" ")[0] ?? "";
    if (!existing.has(name)) db.exec(`ALTER TABLE projection_agent_memories ADD COLUMN ${column}`);
  }
  db.exec(V85_AGENT_MEMORY_UPDATE_TRIGGER_SQL);
}

export const migration: OpenBotMigration = {
  version: 85,
  name: "agent-memory-archive",
  up: addAgentMemoryArchive,
};
