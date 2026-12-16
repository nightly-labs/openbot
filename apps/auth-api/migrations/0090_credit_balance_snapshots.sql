CREATE TABLE credit_balance_snapshot_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  through_at INTEGER NOT NULL
);

CREATE TABLE credit_balance_snapshots (
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  server_id TEXT,
  ledger_tenths INTEGER NOT NULL,
  CHECK ((user_id IS NULL) <> (server_id IS NULL))
);

CREATE UNIQUE INDEX credit_balance_snapshots_user ON credit_balance_snapshots(user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX credit_balance_snapshots_server ON credit_balance_snapshots(server_id) WHERE server_id IS NOT NULL;

CREATE INDEX credit_ledger_created ON credit_ledger(created_at);
