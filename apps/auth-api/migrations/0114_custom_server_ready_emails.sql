CREATE TABLE custom_server_ready_emails (
  server_id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  queued_at INTEGER NOT NULL,
  next_attempt_at INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'skipped', 'failed', 'unknown'))
);

CREATE INDEX custom_server_ready_emails_due ON custom_server_ready_emails(next_attempt_at)
  WHERE next_attempt_at IS NOT NULL;

CREATE INDEX custom_server_ready_emails_owner ON custom_server_ready_emails(owner_user_id);

CREATE TRIGGER clear_closed_account_custom_server_ready_emails
AFTER UPDATE OF deleted_at ON users
WHEN NEW.deleted_at IS NOT NULL
BEGIN
  DELETE FROM custom_server_ready_emails WHERE owner_user_id = NEW.id;
END;
