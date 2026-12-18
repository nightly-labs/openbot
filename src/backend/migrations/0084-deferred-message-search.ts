import type { OpenBotMigration } from "./migration";

export const V84_DEFERRED_MESSAGE_SEARCH_SQL = `
  CREATE TABLE IF NOT EXISTS thread_message_search_pending (
    thread_id TEXT NOT NULL,
    message_id TEXT NOT NULL,
    UNIQUE(thread_id, message_id)
  );
  DROP TRIGGER IF EXISTS thread_message_search_insert;
  DROP TRIGGER IF EXISTS thread_message_search_update;
  DROP TRIGGER IF EXISTS thread_message_search_delete;
  CREATE TRIGGER thread_message_search_insert AFTER INSERT ON projection_thread_messages BEGIN
    INSERT INTO thread_message_search_pending(thread_id, message_id)
      SELECT new.thread_id, new.message_id
      WHERE NOT EXISTS (
        SELECT 1 FROM thread_message_search_pending
        WHERE thread_id = new.thread_id AND message_id = new.message_id
      );
  END;
  CREATE TRIGGER thread_message_search_update AFTER UPDATE OF message_json, status ON projection_thread_messages
    WHEN new.status IS NOT 'streaming' AND (
      old.status IS 'streaming'
      OR COALESCE(json_extract(old.message_json, '$.text'), '') IS NOT COALESCE(json_extract(new.message_json, '$.text'), '')
    ) BEGIN
    INSERT INTO thread_message_search_pending(thread_id, message_id)
      SELECT new.thread_id, new.message_id
      WHERE NOT EXISTS (
        SELECT 1 FROM thread_message_search_pending
        WHERE thread_id = new.thread_id AND message_id = new.message_id
      );
  END;
  CREATE TRIGGER thread_message_search_delete AFTER DELETE ON projection_thread_messages BEGIN
    DELETE FROM thread_message_search
      WHERE rowid IN (
        SELECT search_rowid FROM thread_message_search_map
        WHERE thread_id = old.thread_id AND message_id = old.message_id
      );
    DELETE FROM thread_message_search_map
      WHERE thread_id = old.thread_id AND message_id = old.message_id;
    DELETE FROM thread_message_search_pending
      WHERE thread_id = old.thread_id AND message_id = old.message_id;
  END;
`;

export const migration: OpenBotMigration = {
  version: 84,
  name: "deferred-message-search",
  up: (db) => db.exec(V84_DEFERRED_MESSAGE_SEARCH_SQL),
};
