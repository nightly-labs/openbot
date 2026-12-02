CREATE TABLE billing_d1_changes (
  change_id INTEGER PRIMARY KEY,
  table_name TEXT NOT NULL,
  row_key TEXT NOT NULL
);

CREATE TABLE billing_d1_capture (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  epoch INTEGER NOT NULL DEFAULT 0,
  copy_failures INTEGER NOT NULL DEFAULT 0,
  last_failure_at INTEGER,
  last_failure TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);
INSERT INTO billing_d1_capture (id) VALUES (1);

CREATE TRIGGER billing_d1_credit_media_models_insert AFTER INSERT ON credit_media_models
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_media_models', json_array(NEW.model_id));
END;

CREATE TRIGGER billing_d1_credit_media_models_update AFTER UPDATE ON credit_media_models
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_media_models', json_array(NEW.model_id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_media_models', json_array(OLD.model_id) WHERE OLD.model_id IS NOT NEW.model_id;
END;

CREATE TRIGGER billing_d1_credit_media_models_delete AFTER DELETE ON credit_media_models
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_media_models', json_array(OLD.model_id));
END;

CREATE TRIGGER billing_d1_credit_media_prices_insert AFTER INSERT ON credit_media_prices
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_media_prices', json_array(NEW.model_id, NEW.resolution));
END;

CREATE TRIGGER billing_d1_credit_media_prices_update AFTER UPDATE ON credit_media_prices
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_media_prices', json_array(NEW.model_id, NEW.resolution));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_media_prices', json_array(OLD.model_id, OLD.resolution) WHERE OLD.model_id IS NOT NEW.model_id OR OLD.resolution IS NOT NEW.resolution;
END;

CREATE TRIGGER billing_d1_credit_media_prices_delete AFTER DELETE ON credit_media_prices
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_media_prices', json_array(OLD.model_id, OLD.resolution));
END;

CREATE TRIGGER billing_d1_credit_codes_insert AFTER INSERT ON credit_codes
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_codes', json_array(NEW.code_id));
END;

CREATE TRIGGER billing_d1_credit_codes_update AFTER UPDATE ON credit_codes
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_codes', json_array(NEW.code_id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_codes', json_array(OLD.code_id) WHERE OLD.code_id IS NOT NEW.code_id;
END;

CREATE TRIGGER billing_d1_credit_codes_delete AFTER DELETE ON credit_codes
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_codes', json_array(OLD.code_id));
END;

CREATE TRIGGER billing_d1_credit_code_limits_insert AFTER INSERT ON credit_code_limits
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_code_limits', json_array(NEW.key_hash, NEW.window_start));
END;

CREATE TRIGGER billing_d1_credit_code_limits_update AFTER UPDATE ON credit_code_limits
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_code_limits', json_array(NEW.key_hash, NEW.window_start));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_code_limits', json_array(OLD.key_hash, OLD.window_start) WHERE OLD.key_hash IS NOT NEW.key_hash OR OLD.window_start IS NOT NEW.window_start;
END;

CREATE TRIGGER billing_d1_credit_code_limits_delete AFTER DELETE ON credit_code_limits
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_code_limits', json_array(OLD.key_hash, OLD.window_start));
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_insert AFTER INSERT ON credit_code_redemptions
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_code_redemptions', json_array(NEW.code_id, NEW.user_id));
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_update AFTER UPDATE ON credit_code_redemptions
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_code_redemptions', json_array(NEW.code_id, NEW.user_id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_code_redemptions', json_array(OLD.code_id, OLD.user_id) WHERE OLD.code_id IS NOT NEW.code_id OR OLD.user_id IS NOT NEW.user_id;
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_delete AFTER DELETE ON credit_code_redemptions
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_code_redemptions', json_array(OLD.code_id, OLD.user_id));
END;

CREATE TRIGGER billing_d1_credit_purchases_insert AFTER INSERT ON credit_purchases
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_purchases', json_array(NEW.checkout_session_id));
END;

CREATE TRIGGER billing_d1_credit_purchases_update AFTER UPDATE ON credit_purchases
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_purchases', json_array(NEW.checkout_session_id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_purchases', json_array(OLD.checkout_session_id) WHERE OLD.checkout_session_id IS NOT NEW.checkout_session_id;
END;

CREATE TRIGGER billing_d1_credit_purchases_delete AFTER DELETE ON credit_purchases
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_purchases', json_array(OLD.checkout_session_id));
END;

CREATE TRIGGER billing_d1_credit_grants_insert AFTER INSERT ON credit_grants
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_grants', json_array(NEW.grant_id));
END;

CREATE TRIGGER billing_d1_credit_grants_update AFTER UPDATE ON credit_grants
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_grants', json_array(NEW.grant_id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_grants', json_array(OLD.grant_id) WHERE OLD.grant_id IS NOT NEW.grant_id;
END;

CREATE TRIGGER billing_d1_credit_grants_delete AFTER DELETE ON credit_grants
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_grants', json_array(OLD.grant_id));
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_insert AFTER INSERT ON credit_welcome_inboxes
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_welcome_inboxes', json_array(NEW.inbox));
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_update AFTER UPDATE ON credit_welcome_inboxes
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_welcome_inboxes', json_array(NEW.inbox));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_welcome_inboxes', json_array(OLD.inbox) WHERE OLD.inbox IS NOT NEW.inbox;
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_delete AFTER DELETE ON credit_welcome_inboxes
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_welcome_inboxes', json_array(OLD.inbox));
END;

CREATE TRIGGER billing_d1_credit_holds_insert AFTER INSERT ON credit_holds
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_holds', json_array(NEW.job_id));
END;

CREATE TRIGGER billing_d1_credit_holds_update AFTER UPDATE ON credit_holds
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_holds', json_array(NEW.job_id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_holds', json_array(OLD.job_id) WHERE OLD.job_id IS NOT NEW.job_id;
END;

CREATE TRIGGER billing_d1_credit_holds_delete AFTER DELETE ON credit_holds
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_holds', json_array(OLD.job_id));
END;

CREATE TRIGGER billing_d1_credit_ledger_insert AFTER INSERT ON credit_ledger
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_ledger', json_array(NEW.entry_id));
END;

CREATE TRIGGER billing_d1_credit_ledger_update AFTER UPDATE ON credit_ledger
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_ledger', json_array(NEW.entry_id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_ledger', json_array(OLD.entry_id) WHERE OLD.entry_id IS NOT NEW.entry_id;
END;

CREATE TRIGGER billing_d1_credit_ledger_delete AFTER DELETE ON credit_ledger
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_ledger', json_array(OLD.entry_id));
END;

CREATE TRIGGER billing_d1_credit_audit_insert AFTER INSERT ON credit_audit
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_audit', json_array(NEW.audit_id));
END;

CREATE TRIGGER billing_d1_credit_audit_update AFTER UPDATE ON credit_audit
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_audit', json_array(NEW.audit_id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_audit', json_array(OLD.audit_id) WHERE OLD.audit_id IS NOT NEW.audit_id;
END;

CREATE TRIGGER billing_d1_credit_audit_delete AFTER DELETE ON credit_audit
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_audit', json_array(OLD.audit_id));
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_insert AFTER INSERT ON credit_balance_snapshot_state
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_balance_snapshot_state', json_array(NEW.id));
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_update AFTER UPDATE ON credit_balance_snapshot_state
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_balance_snapshot_state', json_array(NEW.id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_balance_snapshot_state', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_delete AFTER DELETE ON credit_balance_snapshot_state
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_balance_snapshot_state', json_array(OLD.id));
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_insert AFTER INSERT ON credit_balance_snapshots
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_balance_snapshots', json_array(NEW.user_id, NEW.server_id));
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_update AFTER UPDATE ON credit_balance_snapshots
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_balance_snapshots', json_array(NEW.user_id, NEW.server_id));
  INSERT INTO billing_d1_changes (table_name, row_key) SELECT 'credit_balance_snapshots', json_array(OLD.user_id, OLD.server_id) WHERE OLD.user_id IS NOT NEW.user_id OR OLD.server_id IS NOT NEW.server_id;
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_delete AFTER DELETE ON credit_balance_snapshots
WHEN (SELECT enabled FROM billing_d1_capture WHERE id = 1) = 1
BEGIN
  INSERT INTO billing_d1_changes (table_name, row_key) VALUES ('credit_balance_snapshots', json_array(OLD.user_id, OLD.server_id));
END;
