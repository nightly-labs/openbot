CREATE TABLE IF NOT EXISTS near_wallet_intents (
  correlation_id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS near_wallet_intents_created ON near_wallet_intents (created_at);

CREATE TABLE IF NOT EXISTS near_wallet_reservations (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS near_wallet_reservations_owner ON near_wallet_reservations (owner, created_at);

CREATE INDEX IF NOT EXISTS near_wallet_reservations_created ON near_wallet_reservations (created_at);
