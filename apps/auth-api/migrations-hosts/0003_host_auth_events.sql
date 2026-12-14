CREATE TABLE host_auth_events (
  event_id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL,
  pending_targets TEXT,
  attempted_at INTEGER
);

CREATE INDEX host_auth_events_pending
  ON host_auth_events(next_attempt_at, created_at);

CREATE INDEX host_auth_events_attempted
  ON host_auth_events(attempted_at, event_id);

CREATE TABLE host_apps_changes (
  change_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('transfer', 'remove')),
  host_id TEXT NOT NULL,
  from_user_id TEXT,
  to_user_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX host_apps_changes_created
  ON host_apps_changes(created_at, change_id);
