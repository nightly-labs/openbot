PRAGMA defer_foreign_keys = true;

DROP TRIGGER IF EXISTS billing_analytics_events_user_deleted;

CREATE TABLE billing_analytics_events_next (
  source_key TEXT PRIMARY KEY,
  profile_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL CHECK(event_name IN ('billing_action', 'revenue', 'billing_snapshot', 'billing_history')),
  properties_json TEXT NOT NULL,
  event_timestamp INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending', 'sending', 'sent', 'uncertain', 'rejected')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  next_attempt_at INTEGER NOT NULL DEFAULT 0,
  claimed_at INTEGER,
  claim_token TEXT,
  last_status INTEGER,
  last_error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT INTO billing_analytics_events_next (
  source_key, profile_id, event_name, properties_json, event_timestamp, status, attempts, next_attempt_at,
  claimed_at, claim_token, last_status, last_error, created_at, updated_at
)
SELECT
  source_key, profile_id, event_name, properties_json, event_timestamp, status, attempts, next_attempt_at,
  claimed_at, claim_token, last_status, last_error, created_at, updated_at
FROM billing_analytics_events;

DROP TABLE billing_analytics_events;

ALTER TABLE billing_analytics_events_next RENAME TO billing_analytics_events;

CREATE INDEX billing_analytics_events_ready
  ON billing_analytics_events(status, next_attempt_at, created_at)
  WHERE status IN ('pending', 'rejected');

CREATE INDEX billing_analytics_events_profile
  ON billing_analytics_events(profile_id, event_timestamp)
  WHERE profile_id IS NOT NULL;

CREATE INDEX billing_analytics_events_sending
  ON billing_analytics_events(claimed_at)
  WHERE status = 'sending';

CREATE TRIGGER billing_analytics_events_user_deleted
BEFORE DELETE ON users
BEGIN
  UPDATE billing_analytics_events
     SET status = 'rejected', next_attempt_at = 0, claimed_at = NULL, claim_token = NULL,
         last_error = 'profile_deleted', updated_at = strftime('%s', 'now') * 1000
   WHERE profile_id = OLD.id AND status IN ('pending', 'sending', 'uncertain', 'rejected');
END;
