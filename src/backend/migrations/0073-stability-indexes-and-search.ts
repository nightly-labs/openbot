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
  CREATE VIRTUAL TABLE IF NOT EXISTS thread_message_search USING fts5(
    text, tokenize='trigram'
  );
  CREATE TRIGGER IF NOT EXISTS thread_message_search_insert AFTER INSERT ON projection_thread_messages BEGIN
    INSERT INTO thread_message_search(rowid, text)
      VALUES (new.rowid, COALESCE(json_extract(new.message_json, '$.text'), ''));
  END;
  CREATE TRIGGER IF NOT EXISTS thread_message_search_update AFTER UPDATE OF message_json ON projection_thread_messages
    WHEN COALESCE(json_extract(old.message_json, '$.text'), '') IS NOT COALESCE(json_extract(new.message_json, '$.text'), '') BEGIN
    DELETE FROM thread_message_search WHERE rowid = old.rowid;
    INSERT INTO thread_message_search(rowid, text)
      VALUES (new.rowid, COALESCE(json_extract(new.message_json, '$.text'), ''));
  END;
  CREATE TRIGGER IF NOT EXISTS thread_message_search_delete AFTER DELETE ON projection_thread_messages BEGIN
    DELETE FROM thread_message_search WHERE rowid = old.rowid;
  END;
`;

export const migration: OpenBotMigration = {
  version: 73,
  name: "stability-indexes-and-search",
  up: (db) => {
    db.exec(V73_STABILITY_INDEXES_AND_SEARCH_SQL);
    db.exec(
      `DELETE FROM thread_message_search;
       INSERT INTO thread_message_search(rowid, text)
       SELECT rowid, COALESCE(json_extract(message_json, '$.text'), '') FROM projection_thread_messages`,
    );
  },
};
