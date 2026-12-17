ALTER TABLE users ADD COLUMN follow_up_preferences TEXT CHECK (
  follow_up_preferences IS NULL OR (
    json_valid(follow_up_preferences)
    AND json_type(follow_up_preferences, '$.revision') IS 'integer'
    AND json_extract(follow_up_preferences, '$.revision') > 0
  )
);

CREATE TRIGGER auth_session_changes_follow_up_preferences
AFTER UPDATE OF follow_up_preferences ON users
WHEN NEW.follow_up_preferences IS NOT OLD.follow_up_preferences AND NEW.deleted_at IS NULL
BEGIN
  INSERT INTO auth_session_changes(kind, subject_id, changed_at)
  VALUES ('user', NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER));
END;

CREATE TRIGGER clear_closed_account_follow_up_preferences
AFTER UPDATE OF deleted_at ON users
WHEN NEW.deleted_at IS NOT NULL AND NEW.follow_up_preferences IS NOT NULL
BEGIN
  UPDATE users SET follow_up_preferences = NULL WHERE id = NEW.id;
END;
