CREATE TABLE IF NOT EXISTS mail_suppressions (
  address_hash TEXT PRIMARY KEY,
  reason TEXT NOT NULL CHECK (reason IN ('bounce', 'complaint')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_suppressions_bounce_updated ON mail_suppressions(updated_at)
  WHERE reason = 'bounce';

CREATE TABLE IF NOT EXISTS mail_delivery_events (
  event_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('sent', 'bounced', 'complained')),
  occurred_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_delivery_events_occurred ON mail_delivery_events(occurred_at, kind);

CREATE TABLE IF NOT EXISTS mail_recipient_days (
  address_hash TEXT NOT NULL,
  day INTEGER NOT NULL,
  sends INTEGER NOT NULL,
  PRIMARY KEY (address_hash, day)
);
CREATE INDEX IF NOT EXISTS mail_recipient_days_day ON mail_recipient_days(day);

CREATE TABLE IF NOT EXISTS mail_reputation_alerts (
  metric TEXT PRIMARY KEY CHECK (metric IN ('bounce', 'complaint')),
  level TEXT NOT NULL CHECK (level IN ('ok', 'near', 'warning', 'critical')),
  alerted_at INTEGER NOT NULL
);
