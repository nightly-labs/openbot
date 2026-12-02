CREATE TABLE extension_sign_in_requests (
  id TEXT PRIMARY KEY,
  poll_token_hash TEXT NOT NULL UNIQUE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  extension_id TEXT NOT NULL,
  client_challenge TEXT NOT NULL,
  match_number INTEGER NOT NULL CHECK (match_number BETWEEN 10 AND 99),
  choices TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('macos', 'windows', 'linux', 'chromeos', 'unknown')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'denied', 'blocked')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  answered_at INTEGER,
  code_issued_at INTEGER
);

CREATE INDEX extension_sign_in_requests_user_created ON extension_sign_in_requests(user_id, created_at);
CREATE INDEX extension_sign_in_requests_expires_at ON extension_sign_in_requests(expires_at);

CREATE TABLE extension_sign_in_snoozes (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  snoozed_until INTEGER NOT NULL
);

CREATE INDEX extension_sign_in_snoozes_until ON extension_sign_in_snoozes(snoozed_until);
