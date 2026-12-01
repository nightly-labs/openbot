CREATE TABLE credit_audit (
  audit_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  event TEXT NOT NULL CHECK (length(event) BETWEEN 1 AND 40),
  result TEXT NOT NULL CHECK (result IN ('ok', 'failed')),
  code TEXT CHECK (code IS NULL OR length(code) BETWEEN 1 AND 60),
  user_id TEXT,
  server_id TEXT,
  actor_user_id TEXT,
  credits_tenths INTEGER,
  model_id TEXT,
  reference TEXT,
  detail TEXT CHECK (detail IS NULL OR (json_valid(detail) AND length(detail) <= 1000))
);
CREATE INDEX credit_audit_actor ON credit_audit(actor_user_id, created_at) WHERE actor_user_id IS NOT NULL;
CREATE INDEX credit_audit_failed ON credit_audit(created_at) WHERE result = 'failed';
CREATE INDEX credit_audit_reference ON credit_audit(reference) WHERE reference IS NOT NULL;
CREATE INDEX credit_audit_server ON credit_audit(server_id, created_at) WHERE server_id IS NOT NULL;
CREATE INDEX credit_audit_time ON credit_audit(created_at);
CREATE INDEX credit_audit_user ON credit_audit(user_id, created_at) WHERE user_id IS NOT NULL;

CREATE TABLE credit_balance_snapshot_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  through_at INTEGER NOT NULL
);

CREATE TABLE credit_balance_snapshots (
  user_id TEXT,
  server_id TEXT,
  ledger_tenths INTEGER NOT NULL,
  CHECK ((user_id IS NULL) <> (server_id IS NULL))
);
CREATE UNIQUE INDEX credit_balance_snapshots_server ON credit_balance_snapshots(server_id) WHERE server_id IS NOT NULL;
CREATE UNIQUE INDEX credit_balance_snapshots_user ON credit_balance_snapshots(user_id) WHERE user_id IS NOT NULL;

CREATE TABLE credit_code_limits (
  key_hash TEXT NOT NULL CHECK (length(key_hash) = 64),
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL CHECK (count > 0),
  PRIMARY KEY (key_hash, window_start)
);
CREATE INDEX credit_code_limits_window ON credit_code_limits(window_start);

CREATE TABLE credit_codes (
  code_id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL UNIQUE CHECK (length(code_hash) = 64),
  credits_tenths INTEGER NOT NULL CHECK (credits_tenths > 0),
  max_redemptions INTEGER NOT NULL DEFAULT 1 CHECK (max_redemptions > 0),
  redemptions INTEGER NOT NULL DEFAULT 0 CHECK (redemptions >= 0 AND redemptions <= max_redemptions),
  grant_days INTEGER NOT NULL DEFAULT 365 CHECK (grant_days BETWEEN 1 AND 3650),
  expires_at INTEGER,
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 200),
  campaign TEXT NOT NULL DEFAULT '' CHECK (length(campaign) <= 40),
  created_at INTEGER NOT NULL,
  disabled_at INTEGER
);
CREATE INDEX credit_codes_created ON credit_codes(created_at);

CREATE TABLE credit_code_redemptions (
  code_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  server_id TEXT,
  grant_id TEXT NOT NULL UNIQUE,
  redeemed_at INTEGER NOT NULL,
  PRIMARY KEY (code_id, user_id)
);
CREATE INDEX credit_code_redemptions_user ON credit_code_redemptions(user_id, redeemed_at);

CREATE TABLE credit_grants (
  grant_id TEXT PRIMARY KEY,
  user_id TEXT,
  server_id TEXT,
  credits_tenths INTEGER NOT NULL CHECK (credits_tenths > 0),
  remaining_tenths INTEGER NOT NULL CHECK (remaining_tenths >= 0 AND remaining_tenths <= credits_tenths),
  source TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > starts_at),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired')),
  created_at INTEGER NOT NULL,
  scope TEXT NOT NULL DEFAULT 'all' CHECK (scope IN ('all', 'welcome')),
  CHECK ((user_id IS NULL) <> (server_id IS NULL))
);
CREATE INDEX credit_grants_due ON credit_grants(expires_at) WHERE status = 'active';
CREATE INDEX credit_grants_server ON credit_grants(server_id, expires_at) WHERE status = 'active' AND server_id IS NOT NULL;
CREATE INDEX credit_grants_source ON credit_grants(source, expires_at);
CREATE INDEX credit_grants_user ON credit_grants(user_id, expires_at) WHERE status = 'active' AND user_id IS NOT NULL;

CREATE TABLE credit_holds (
  job_id TEXT PRIMARY KEY,
  user_id TEXT,
  server_id TEXT,
  actor_user_id TEXT,
  model_id TEXT NOT NULL,
  credits_tenths INTEGER NOT NULL CHECK (credits_tenths > 0),
  status TEXT NOT NULL DEFAULT 'held' CHECK (status IN ('held', 'charged', 'released')),
  outcome TEXT CHECK (outcome IS NULL OR outcome IN ('completed', 'failed', 'canceled', 'refused', 'abandoned', 'expired')),
  charged_tenths INTEGER CHECK (charged_tenths IS NULL OR (charged_tenths >= 0 AND charged_tenths <= credits_tenths)),
  provider_job_id TEXT,
  created_at INTEGER NOT NULL,
  check_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  settled_at INTEGER,
  submitted_at INTEGER,
  upstream TEXT,
  upstream_model TEXT,
  upstream_params TEXT,
  submit_lease_until INTEGER,
  upstream_fields TEXT,
  funding TEXT NOT NULL DEFAULT 'paid' CHECK (funding IN ('paid', 'welcome')),
  via_server_id TEXT,
  failure_reason TEXT,
  CHECK ((user_id IS NULL) <> (server_id IS NULL)),
  CHECK ((status = 'held') = (outcome IS NULL)),
  CHECK ((status = 'charged') = (charged_tenths IS NOT NULL))
);
CREATE INDEX credit_holds_due ON credit_holds(check_at) WHERE status = 'held';
CREATE UNIQUE INDEX credit_holds_provider_job ON credit_holds(provider_job_id) WHERE provider_job_id IS NOT NULL;
CREATE INDEX credit_holds_server ON credit_holds(server_id) WHERE status = 'held' AND server_id IS NOT NULL;
CREATE INDEX credit_holds_server_created ON credit_holds(server_id, created_at) WHERE server_id IS NOT NULL;
CREATE INDEX credit_holds_user ON credit_holds(user_id) WHERE status = 'held' AND user_id IS NOT NULL;
CREATE INDEX credit_holds_user_created ON credit_holds(user_id, created_at) WHERE user_id IS NOT NULL;

CREATE TABLE credit_ledger (
  entry_id TEXT PRIMARY KEY,
  user_id TEXT,
  server_id TEXT,
  amount_tenths INTEGER NOT NULL CHECK (amount_tenths <> 0),
  kind TEXT NOT NULL CHECK (kind IN ('purchase', 'transfer', 'reversal', 'spend', 'grant', 'expiry')),
  actor_user_id TEXT,
  reference TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  CHECK ((user_id IS NULL) <> (server_id IS NULL))
);
CREATE INDEX credit_ledger_created ON credit_ledger(created_at);
CREATE INDEX credit_ledger_server ON credit_ledger(server_id) WHERE server_id IS NOT NULL;
CREATE INDEX credit_ledger_server_created ON credit_ledger(server_id, created_at) WHERE server_id IS NOT NULL;
CREATE INDEX credit_ledger_user ON credit_ledger(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX credit_ledger_user_created ON credit_ledger(user_id, created_at) WHERE user_id IS NOT NULL;

CREATE TABLE credit_media_models (
  model_id TEXT PRIMARY KEY CHECK (length(model_id) BETWEEN 1 AND 80),
  upstream_id TEXT NOT NULL CHECK (length(upstream_id) BETWEEN 1 AND 200),
  kind TEXT NOT NULL CHECK (kind IN ('image', 'video')),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  maker TEXT NOT NULL CHECK (length(maker) BETWEEN 1 AND 80),
  variant TEXT CHECK (variant IS NULL OR length(variant) BETWEEN 1 AND 40),
  position INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  specs TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(specs)),
  upstream_params TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(upstream_params)),
  updated_at INTEGER NOT NULL,
  upstream TEXT NOT NULL DEFAULT 'router' CHECK (length(upstream) BETWEEN 1 AND 40)
);
CREATE INDEX credit_media_models_enabled ON credit_media_models(enabled, kind, position);

CREATE TABLE credit_media_prices (
  model_id TEXT NOT NULL,
  resolution TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL CHECK (unit IN ('item', 'second')),
  credits REAL NOT NULL CHECK (credits > 0),
  silent_credits REAL CHECK (silent_credits IS NULL OR (silent_credits > 0 AND silent_credits <= credits)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (model_id, resolution)
);

CREATE TABLE credit_purchases (
  checkout_session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  server_id TEXT,
  credits INTEGER NOT NULL CHECK (credits > 0),
  currency TEXT NOT NULL,
  amount INTEGER CHECK (amount IS NULL OR amount >= 0),
  payment_intent_id TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paid', 'expired')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX credit_purchases_payment_intent ON credit_purchases(payment_intent_id) WHERE payment_intent_id IS NOT NULL;
CREATE INDEX credit_purchases_user ON credit_purchases(user_id, created_at);

CREATE TABLE credit_welcome_inboxes (
  inbox TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);

CREATE TABLE billing_d1_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  epoch INTEGER NOT NULL DEFAULT 0,
  lease_owner TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0,
  drained_changes INTEGER NOT NULL DEFAULT 0,
  last_drain_at INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0
);
INSERT INTO billing_d1_state (id) VALUES (1);

CREATE TABLE billing_d1_backfill (
  table_name TEXT PRIMARY KEY,
  epoch INTEGER NOT NULL,
  phase TEXT NOT NULL CHECK (phase IN ('wipe', 'copy', 'done')),
  cursor INTEGER NOT NULL DEFAULT 0,
  copied INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER,
  updated_at INTEGER NOT NULL
);

CREATE TABLE billing_d1_compare_pending (
  query_key TEXT PRIMARY KEY,
  sql TEXT NOT NULL,
  params TEXT NOT NULL CHECK (json_valid(params)),
  tables TEXT NOT NULL CHECK (json_valid(tables)),
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE billing_d1_compare_counts (
  day TEXT NOT NULL,
  table_name TEXT NOT NULL,
  same INTEGER NOT NULL DEFAULT 0,
  different INTEGER NOT NULL DEFAULT 0,
  unsettled INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, table_name)
);

CREATE TABLE billing_d1_compare_differences (
  difference_id INTEGER PRIMARY KEY,
  day TEXT NOT NULL,
  table_name TEXT NOT NULL,
  sql TEXT NOT NULL,
  params TEXT NOT NULL,
  main_rows INTEGER NOT NULL,
  billing_rows INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
