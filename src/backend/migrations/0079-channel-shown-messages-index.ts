import type { OpenBotMigration } from "./migration";

export const V79_CHANNEL_SHOWN_MESSAGES_INDEX_SQL = `
  CREATE INDEX IF NOT EXISTS channel_messages_shown_sequence
    ON projection_channel_messages(channel_id, sequence)
    WHERE (instr(message_json, '"deleted"') = 0 OR json_extract(message_json, '$.deleted') IS NOT 1);
`;

export const migration: OpenBotMigration = {
  version: 79,
  name: "channel-shown-messages-index",
  up: (db) => db.exec(V79_CHANNEL_SHOWN_MESSAGES_INDEX_SQL),
};
