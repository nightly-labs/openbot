ALTER TABLE users ADD COLUMN license_reminder_claimed INTEGER NOT NULL DEFAULT 0
  CHECK (license_reminder_claimed IN (0, 1));

CREATE TRIGGER clear_closed_account_license_reminder
AFTER UPDATE OF deleted_at ON users
WHEN NEW.deleted_at IS NOT NULL AND NEW.license_reminder_claimed = 1
BEGIN
  UPDATE users SET license_reminder_claimed = 0 WHERE id = NEW.id;
END;
