// @vitest-environment node
import { expect, it } from "vitest";
import {
  buildDatabaseAtVersion,
  healthProblems,
  openHarnessDatabase,
  readAppliedVersions,
  readNormalizedDeclarations,
} from "./migration-harness";
import { migrateOpenBotDatabase } from "./openbot-database-schema";

it("keeps a preview worker model and adds the file history that the preview did not record at version 78", () => {
  const db = openHarnessDatabase();
  const fresh = openHarnessDatabase();
  try {
    buildDatabaseAtVersion(db, 77);
    db.exec(`
      ALTER TABLE projection_agent_threads ADD COLUMN model_json TEXT;
      INSERT INTO schema_migrations VALUES (78, 'preview');
      INSERT INTO projection_threads VALUES ('t', 'a', 'Existing task', NULL, 'now', 'now', 1);
      INSERT INTO projection_agent_threads
        (thread_id, agent_id, origin, title, title_source, created_at, updated_at, last_event_sequence, model_json)
      VALUES ('t', 'a', 'agent', 'Existing task', 'agent', 'now', 'now', 1, '{"provider":"codex","model":"gpt-5.4"}');
      CREATE TEMP TRIGGER fail_marker BEFORE INSERT ON schema_migrations WHEN new.version=80
      BEGIN SELECT RAISE(ABORT, 'late failure'); END;
    `);
    const tasks = () => db.prepare("SELECT * FROM projection_agent_threads").all();
    const before = tasks();
    expect(() => migrateOpenBotDatabase(db)).toThrow("migration to version 80 failed");
    expect(readAppliedVersions(db).at(-1)).toBe(79);
    expect(db.prepare("SELECT 1 FROM sqlite_master WHERE name='thread_file_history'").get()).toBeUndefined();
    expect(tasks()).toEqual(before);
    db.exec("DROP TRIGGER fail_marker");

    migrateOpenBotDatabase(fresh);
    migrateOpenBotDatabase(db);
    expect(readNormalizedDeclarations(db)).toEqual(readNormalizedDeclarations(fresh));
    expect(readAppliedVersions(db)).toEqual(readAppliedVersions(fresh));
    expect(db.prepare("SELECT * FROM thread_file_history").all()).toEqual([]);
    expect(tasks()).toEqual(before);
    expect(healthProblems(db)).toEqual([]);
    migrateOpenBotDatabase(db);
    expect(tasks()).toEqual(before);
  } finally {
    db.close();
    fresh.close();
  }
});
