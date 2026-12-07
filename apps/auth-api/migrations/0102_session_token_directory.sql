CREATE TABLE session_token_directory (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('auth', 'watch')),
  session_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX session_token_directory_user ON session_token_directory(user_id);
