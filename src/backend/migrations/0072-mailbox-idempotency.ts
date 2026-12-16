import type { OpenBotMigration } from "./migration";
import { isDynamicRecord, isString } from "./runtime-values";

export const V72_MAILBOX_IDEMPOTENCY_SQL = `
  CREATE TABLE IF NOT EXISTS projection_mailbox_idempotency (
    idempotency_key TEXT PRIMARY KEY,
    message_id TEXT NOT NULL
  );
`;

export const migration: OpenBotMigration = {
  version: 72,
  name: "mailbox-idempotency",
  up: (db) => {
    db.exec(V72_MAILBOX_IDEMPOTENCY_SQL);
    const row = db.prepare("SELECT metadata_json FROM projection_queue_state WHERE agent_id = '__mailbox__'").get();
    if (!isDynamicRecord(row) || !isString(row.metadata_json)) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.metadata_json);
    } catch {
      return;
    }
    if (!isDynamicRecord(parsed) || !isDynamicRecord(parsed.idempotency)) return;
    const insert = db.prepare(
      `INSERT INTO projection_mailbox_idempotency (idempotency_key, message_id)
       VALUES (?, ?)
       ON CONFLICT(idempotency_key) DO UPDATE SET
         message_id = excluded.message_id`,
    );
    for (const [key, messageId] of Object.entries(parsed.idempotency)) {
      if (!isString(messageId)) continue;
      insert.run(key, messageId);
    }
    const { idempotency: _removed, ...rest } = parsed;
    db.prepare("UPDATE projection_queue_state SET metadata_json = ? WHERE agent_id = '__mailbox__'").run(
      JSON.stringify(rest),
    );
  },
};
