import type { OpenBotMigration } from "./migration";

export const migration: OpenBotMigration = {
  version: 82,
  name: "proactive-follow-ups",
  up: (db) =>
    db.exec(`
      CREATE TABLE IF NOT EXISTS proactive_follow_ups (
        member_id TEXT PRIMARY KEY NOT NULL,
        state_json TEXT NOT NULL CHECK(json_valid(state_json)),
        next_due_at TEXT
      );
      CREATE INDEX IF NOT EXISTS proactive_follow_ups_due ON proactive_follow_ups(next_due_at)
        WHERE next_due_at IS NOT NULL;
    `),
};
