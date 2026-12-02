import type { OpenBotMigration } from "./migration";

export const V73_STABILITY_INDEXES_AND_SEARCH_SQL = `
  CREATE INDEX IF NOT EXISTS projection_turns_thread
    ON projection_turns(thread_id);
  CREATE INDEX IF NOT EXISTS projection_turns_provider_session
    ON projection_turns(provider_session_id);
  CREATE INDEX IF NOT EXISTS projection_turns_running
    ON projection_turns(status) WHERE status = 'running';
  CREATE INDEX IF NOT EXISTS projection_deliveries_message
    ON projection_deliveries(message_id);
  CREATE INDEX IF NOT EXISTS projection_deliveries_recipient
    ON projection_deliveries(recipient_agent_id);
  CREATE INDEX IF NOT EXISTS projection_thread_summaries_thread
    ON projection_thread_summaries(thread_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS thread_message_search_map (
    search_rowid INTEGER PRIMARY KEY AUTOINCREMENT,
    thread_id TEXT NOT NULL,
    message_id TEXT NOT NULL,
    UNIQUE(thread_id, message_id)
  );
  CREATE TABLE IF NOT EXISTS thread_message_search_state (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    backfilled INTEGER NOT NULL DEFAULT 0 CHECK(backfilled IN (0, 1)),
    after_rowid INTEGER NOT NULL DEFAULT 0 CHECK(after_rowid >= 0)
  );
  CREATE VIRTUAL TABLE IF NOT EXISTS thread_message_search USING fts5(
    text, tokenize='trigram', content='', contentless_delete=1
  );
  CREATE TRIGGER IF NOT EXISTS thread_message_search_insert AFTER INSERT ON projection_thread_messages BEGIN
    DELETE FROM thread_message_search
      WHERE rowid IN (
        SELECT search_rowid FROM thread_message_search_map
        WHERE thread_id = new.thread_id AND message_id = new.message_id
      );
    DELETE FROM thread_message_search_map
      WHERE thread_id = new.thread_id AND message_id = new.message_id;
    INSERT INTO thread_message_search_map(thread_id, message_id)
      VALUES (new.thread_id, new.message_id);
    INSERT INTO thread_message_search(rowid, text)
      SELECT search_rowid, COALESCE(json_extract(new.message_json, '$.text'), '')
      FROM thread_message_search_map
      WHERE thread_id = new.thread_id AND message_id = new.message_id AND new.status IS NOT 'streaming';
  END;
  CREATE TRIGGER IF NOT EXISTS thread_message_search_update AFTER UPDATE OF message_json, status ON projection_thread_messages
    WHEN new.status IS NOT 'streaming' AND (
      old.status IS 'streaming'
      OR COALESCE(json_extract(old.message_json, '$.text'), '') IS NOT COALESCE(json_extract(new.message_json, '$.text'), '')
    ) BEGIN
    INSERT INTO thread_message_search_map(thread_id, message_id)
      SELECT new.thread_id, new.message_id
      WHERE NOT EXISTS (
        SELECT 1 FROM thread_message_search_map
        WHERE thread_id = new.thread_id AND message_id = new.message_id
      );
    DELETE FROM thread_message_search
      WHERE rowid IN (
        SELECT search_rowid FROM thread_message_search_map
        WHERE thread_id = new.thread_id AND message_id = new.message_id
      );
    INSERT INTO thread_message_search(rowid, text)
      SELECT search_rowid, COALESCE(json_extract(new.message_json, '$.text'), '')
      FROM thread_message_search_map
      WHERE thread_id = new.thread_id AND message_id = new.message_id AND new.status IS NOT 'streaming';
  END;
  CREATE TRIGGER IF NOT EXISTS thread_message_search_delete AFTER DELETE ON projection_thread_messages BEGIN
    DELETE FROM thread_message_search
      WHERE rowid IN (
        SELECT search_rowid FROM thread_message_search_map
        WHERE thread_id = old.thread_id AND message_id = old.message_id
      );
    DELETE FROM thread_message_search_map
      WHERE thread_id = old.thread_id AND message_id = old.message_id;
  END;
`;

export const migration: OpenBotMigration = {
  version: 73,
  name: "stability-indexes-and-search",
  up: (db) => {
    db.exec(V73_STABILITY_INDEXES_AND_SEARCH_SQL);
  },
};
