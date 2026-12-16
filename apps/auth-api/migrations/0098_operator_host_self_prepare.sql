ALTER TABLE operator_hosts ADD COLUMN prepare_requested_at INTEGER;

CREATE TABLE IF NOT EXISTS hosted_pool_refill_lease (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  holder TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
