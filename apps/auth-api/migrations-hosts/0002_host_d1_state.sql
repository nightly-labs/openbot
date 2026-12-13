CREATE TABLE host_d1_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  applied_at INTEGER
);

CREATE INDEX host_d1_events_applied ON host_d1_events(applied_at, id);

CREATE TABLE host_d1_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  epoch INTEGER NOT NULL DEFAULT 0,
  lease_owner TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0,
  drained_changes INTEGER NOT NULL DEFAULT 0,
  last_drain_at INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0,
  synced_at INTEGER,
  truth TEXT NOT NULL DEFAULT 'main' CHECK (truth IN ('main', 'host')),
  closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1)),
  bypass INTEGER NOT NULL DEFAULT 0 CHECK (bypass IN (0, 1)),
  reverse INTEGER NOT NULL DEFAULT 0 CHECK (reverse IN (0, 1)),
  hold TEXT
);
INSERT INTO host_d1_state (id) VALUES (1);

CREATE TABLE host_d1_backfill (
  table_name TEXT PRIMARY KEY,
  epoch INTEGER NOT NULL,
  phase TEXT NOT NULL CHECK (phase IN ('wipe', 'copy', 'done')),
  cursor INTEGER NOT NULL DEFAULT 0,
  copied INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER,
  updated_at INTEGER NOT NULL
);

CREATE TABLE host_d1_compare_pending (
  query_key TEXT PRIMARY KEY,
  sql TEXT NOT NULL,
  params TEXT NOT NULL CHECK (json_valid(params)),
  tables TEXT NOT NULL CHECK (json_valid(tables)),
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE host_d1_compare_counts (
  day TEXT NOT NULL,
  table_name TEXT NOT NULL,
  same INTEGER NOT NULL DEFAULT 0,
  different INTEGER NOT NULL DEFAULT 0,
  unsettled INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, table_name)
);

CREATE TABLE host_d1_compare_differences (
  difference_id INTEGER PRIMARY KEY,
  day TEXT NOT NULL,
  table_name TEXT NOT NULL,
  sql TEXT NOT NULL,
  params TEXT NOT NULL,
  main_rows INTEGER NOT NULL,
  host_rows INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TRIGGER host_d1_state_truth_epoch BEFORE UPDATE OF epoch ON host_d1_state
WHEN OLD.truth = 'host' AND NEW.epoch IS NOT OLD.epoch
BEGIN
  SELECT RAISE(ABORT, 'host_d1_truth');
END;

CREATE TABLE host_d1_reverse_changes (
  change_id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL,
  row_key TEXT NOT NULL,
  UNIQUE (table_name, row_key)
);
