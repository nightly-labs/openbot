import type { OpenBotMigration } from "./migration";

export const migration: OpenBotMigration = {
  version: 86,
  name: "proactive-assistance",
  up: (db) =>
    db.exec(`
      CREATE TABLE IF NOT EXISTS proactive_assistance (
        member_id TEXT PRIMARY KEY NOT NULL,
        state_json TEXT NOT NULL CHECK(json_valid(state_json))
      );
      CREATE TABLE IF NOT EXISTS proactive_assistance_accounts (
        provider_key TEXT PRIMARY KEY NOT NULL,
        state_json TEXT NOT NULL CHECK(json_valid(state_json))
      );
    `),
};
