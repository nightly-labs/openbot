import type { OpenBotMigration } from "./migration";
import { isDynamicRecord, isString } from "./runtime-values";

export const V72_MAILBOX_IDEMPOTENCY_SQL = `
  CREATE TABLE IF NOT EXISTS projection_mailbox_idempotency (
    idempotency_key TEXT PRIMARY KEY,
    message_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS projection_mailbox_idempotency_message
    ON projection_mailbox_idempotency(message_id);
  CREATE INDEX IF NOT EXISTS projection_mailbox_idempotency_created_at
    ON projection_mailbox_idempotency(created_at);
`;

export const migration: OpenBotMigration = {
  version: 72,
  name: "mailbox-idempotency",
  up: (db, appliedAt) => {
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
    const selectCreatedAt = db.prepare("SELECT created_at FROM projection_mailbox_messages WHERE message_id = ?");
    const insert = db.prepare(
      `INSERT INTO projection_mailbox_idempotency (idempotency_key, message_id, created_at)
       VALUES (?, ?, ?)
       ON CONFLICT(idempotency_key) DO UPDATE SET
         message_id = excluded.message_id,
         created_at = excluded.created_at`,
    );
    for (const [key, messageId] of Object.entries(parsed.idempotency)) {
      if (!isString(messageId)) continue;
      const messageRow = selectCreatedAt.get(messageId);
      const createdAt =
        isDynamicRecord(messageRow) && isString(messageRow.created_at) ? messageRow.created_at : appliedAt;
      insert.run(key, messageId, createdAt);
    }
    const { idempotency: _removed, ...rest } = parsed;
    db.prepare("UPDATE projection_queue_state SET metadata_json = ? WHERE agent_id = '__mailbox__'").run(
      JSON.stringify(rest),
    );
  },
};
