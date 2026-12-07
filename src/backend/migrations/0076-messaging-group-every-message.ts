import type { DatabaseSync } from "node:sqlite";
import type { OpenBotMigration } from "./migration";
import { isDynamicRecord, isString } from "./runtime-values";

export const V76_MESSAGING_EVERY_MESSAGE_COLUMN_SQL =
  "every_message INTEGER NOT NULL DEFAULT 0 CHECK(every_message IN (0, 1))";

function addEveryMessage(db: DatabaseSync): void {
  const existing = db
    .prepare("PRAGMA table_info(projection_messaging_allowed_senders)")
    .all()
    .some((column) => isDynamicRecord(column) && isString(column.name) && column.name === "every_message");
  if (!existing)
    db.exec(`ALTER TABLE projection_messaging_allowed_senders ADD COLUMN ${V76_MESSAGING_EVERY_MESSAGE_COLUMN_SQL}`);
}

export const migration: OpenBotMigration = {
  version: 76,
  name: "messaging-group-every-message",
  up: addEveryMessage,
};
