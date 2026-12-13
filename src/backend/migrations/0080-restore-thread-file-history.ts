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

export const migration: OpenBotMigration = {
  version: 80,
  name: "restore-thread-file-history",
  up: (db) => db.exec(RESTORE_THREAD_FILE_HISTORY_SQL),
};
