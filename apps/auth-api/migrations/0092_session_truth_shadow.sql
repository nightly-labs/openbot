CREATE TABLE IF NOT EXISTS session_truth_outbox (
  user_id TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS session_truth_outbox_next_attempt_at ON session_truth_outbox(next_attempt_at);

CREATE TABLE IF NOT EXISTS session_truth_counters (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (day, kind)
);

CREATE TABLE IF NOT EXISTS session_truth_progress (
  name TEXT PRIMARY KEY,
  cursor TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  updated_at INTEGER NOT NULL
);
