ALTER TABLE users ADD COLUMN deletion_scheduled_at INTEGER;
ALTER TABLE users ADD COLUMN deletion_lease_until INTEGER;
ALTER TABLE users ADD COLUMN deleted_at INTEGER;
ALTER TABLE users ADD COLUMN deletion_attempts INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS users_deletion_scheduled ON users(deletion_scheduled_at)
  WHERE deletion_scheduled_at IS NOT NULL;
