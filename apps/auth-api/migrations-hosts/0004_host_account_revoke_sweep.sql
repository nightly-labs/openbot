CREATE TABLE host_account_revoke_sweep (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  cursor TEXT NOT NULL DEFAULT '',
  swept_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX remote_sessions_open_sweep
  ON remote_sessions(session_id, user_id, auth_session_hash)
  WHERE ended_at IS NULL;
