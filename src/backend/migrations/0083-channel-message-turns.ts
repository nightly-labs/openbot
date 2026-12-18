import type { OpenBotMigration } from "./migration";

export const V83_CHANNEL_MESSAGE_TURNS_SQL = `
  CREATE INDEX IF NOT EXISTS channel_messages_turn
    ON projection_channel_messages(channel_id, json_extract(message_json, '$.message.turnId'), sequence)
    WHERE json_extract(message_json, '$.message.turnId') IS NOT NULL;
`;

export const migration: OpenBotMigration = {
  version: 83,
  name: "channel-message-turns",
  up: (db) => db.exec(V83_CHANNEL_MESSAGE_TURNS_SQL),
};
