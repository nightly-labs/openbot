ALTER TABLE billing_d1_state ADD COLUMN truth TEXT NOT NULL DEFAULT 'main' CHECK (truth IN ('main', 'billing'));

ALTER TABLE billing_d1_state ADD COLUMN closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1));

ALTER TABLE billing_d1_state ADD COLUMN bypass INTEGER NOT NULL DEFAULT 0 CHECK (bypass IN (0, 1));

ALTER TABLE billing_d1_state ADD COLUMN reverse INTEGER NOT NULL DEFAULT 0 CHECK (reverse IN (0, 1));

CREATE TRIGGER billing_d1_state_truth_epoch BEFORE UPDATE OF epoch ON billing_d1_state
WHEN OLD.truth = 'billing' AND NEW.epoch IS NOT OLD.epoch
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_truth');
END;

CREATE TABLE billing_d1_reverse_changes (
  change_id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL,
  row_key TEXT NOT NULL,
  UNIQUE (table_name, row_key)
);

CREATE TRIGGER billing_d1_credit_media_models_fence_insert BEFORE INSERT ON credit_media_models
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_models_fence_update BEFORE UPDATE ON credit_media_models
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_models_fence_delete BEFORE DELETE ON credit_media_models
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_prices_fence_insert BEFORE INSERT ON credit_media_prices
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_prices_fence_update BEFORE UPDATE ON credit_media_prices
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_prices_fence_delete BEFORE DELETE ON credit_media_prices
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_codes_fence_insert BEFORE INSERT ON credit_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_codes_fence_update BEFORE UPDATE ON credit_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_codes_fence_delete BEFORE DELETE ON credit_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_limits_fence_insert BEFORE INSERT ON credit_code_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_limits_fence_update BEFORE UPDATE ON credit_code_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_limits_fence_delete BEFORE DELETE ON credit_code_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_fence_insert BEFORE INSERT ON credit_code_redemptions
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_fence_update BEFORE UPDATE ON credit_code_redemptions
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_fence_delete BEFORE DELETE ON credit_code_redemptions
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_purchases_fence_insert BEFORE INSERT ON credit_purchases
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_purchases_fence_update BEFORE UPDATE ON credit_purchases
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_purchases_fence_delete BEFORE DELETE ON credit_purchases
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_grants_fence_insert BEFORE INSERT ON credit_grants
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_grants_fence_update BEFORE UPDATE ON credit_grants
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_grants_fence_delete BEFORE DELETE ON credit_grants
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_fence_insert BEFORE INSERT ON credit_welcome_inboxes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_fence_update BEFORE UPDATE ON credit_welcome_inboxes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_fence_delete BEFORE DELETE ON credit_welcome_inboxes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_holds_fence_insert BEFORE INSERT ON credit_holds
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_holds_fence_update BEFORE UPDATE ON credit_holds
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_holds_fence_delete BEFORE DELETE ON credit_holds
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_ledger_fence_insert BEFORE INSERT ON credit_ledger
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_ledger_fence_update BEFORE UPDATE ON credit_ledger
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_ledger_fence_delete BEFORE DELETE ON credit_ledger
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_audit_fence_insert BEFORE INSERT ON credit_audit
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_audit_fence_update BEFORE UPDATE ON credit_audit
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_audit_fence_delete BEFORE DELETE ON credit_audit
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_fence_insert BEFORE INSERT ON credit_balance_snapshot_state
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_fence_update BEFORE UPDATE ON credit_balance_snapshot_state
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_fence_delete BEFORE DELETE ON credit_balance_snapshot_state
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_fence_insert BEFORE INSERT ON credit_balance_snapshots
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_fence_update BEFORE UPDATE ON credit_balance_snapshots
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_fence_delete BEFORE DELETE ON credit_balance_snapshots
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_models_reverse_insert AFTER INSERT ON credit_media_models
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_media_models' AND row_key = json_array(NEW.model_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_media_models', json_array(NEW.model_id));
END;

CREATE TRIGGER billing_d1_credit_media_models_reverse_update AFTER UPDATE ON credit_media_models
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_media_models' AND row_key = json_array(NEW.model_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_media_models', json_array(NEW.model_id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_media_models' AND row_key = json_array(OLD.model_id) AND (OLD.model_id IS NOT NEW.model_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_media_models', json_array(OLD.model_id) WHERE OLD.model_id IS NOT NEW.model_id;
END;

CREATE TRIGGER billing_d1_credit_media_models_reverse_delete AFTER DELETE ON credit_media_models
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_media_models' AND row_key = json_array(OLD.model_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_media_models', json_array(OLD.model_id));
END;

CREATE TRIGGER billing_d1_credit_media_prices_reverse_insert AFTER INSERT ON credit_media_prices
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_media_prices' AND row_key = json_array(NEW.model_id, NEW.resolution);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_media_prices', json_array(NEW.model_id, NEW.resolution));
END;

CREATE TRIGGER billing_d1_credit_media_prices_reverse_update AFTER UPDATE ON credit_media_prices
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_media_prices' AND row_key = json_array(NEW.model_id, NEW.resolution);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_media_prices', json_array(NEW.model_id, NEW.resolution));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_media_prices' AND row_key = json_array(OLD.model_id, OLD.resolution) AND (OLD.model_id IS NOT NEW.model_id OR OLD.resolution IS NOT NEW.resolution);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_media_prices', json_array(OLD.model_id, OLD.resolution) WHERE OLD.model_id IS NOT NEW.model_id OR OLD.resolution IS NOT NEW.resolution;
END;

CREATE TRIGGER billing_d1_credit_media_prices_reverse_delete AFTER DELETE ON credit_media_prices
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_media_prices' AND row_key = json_array(OLD.model_id, OLD.resolution);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_media_prices', json_array(OLD.model_id, OLD.resolution));
END;

CREATE TRIGGER billing_d1_credit_codes_reverse_insert AFTER INSERT ON credit_codes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_codes' AND row_key = json_array(NEW.code_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_codes', json_array(NEW.code_id));
END;

CREATE TRIGGER billing_d1_credit_codes_reverse_update AFTER UPDATE ON credit_codes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_codes' AND row_key = json_array(NEW.code_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_codes', json_array(NEW.code_id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_codes' AND row_key = json_array(OLD.code_id) AND (OLD.code_id IS NOT NEW.code_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_codes', json_array(OLD.code_id) WHERE OLD.code_id IS NOT NEW.code_id;
END;

CREATE TRIGGER billing_d1_credit_codes_reverse_delete AFTER DELETE ON credit_codes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_codes' AND row_key = json_array(OLD.code_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_codes', json_array(OLD.code_id));
END;

CREATE TRIGGER billing_d1_credit_code_limits_reverse_insert AFTER INSERT ON credit_code_limits
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_code_limits' AND row_key = json_array(NEW.key_hash, NEW.window_start);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_code_limits', json_array(NEW.key_hash, NEW.window_start));
END;

CREATE TRIGGER billing_d1_credit_code_limits_reverse_update AFTER UPDATE ON credit_code_limits
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_code_limits' AND row_key = json_array(NEW.key_hash, NEW.window_start);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_code_limits', json_array(NEW.key_hash, NEW.window_start));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_code_limits' AND row_key = json_array(OLD.key_hash, OLD.window_start) AND (OLD.key_hash IS NOT NEW.key_hash OR OLD.window_start IS NOT NEW.window_start);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_code_limits', json_array(OLD.key_hash, OLD.window_start) WHERE OLD.key_hash IS NOT NEW.key_hash OR OLD.window_start IS NOT NEW.window_start;
END;

CREATE TRIGGER billing_d1_credit_code_limits_reverse_delete AFTER DELETE ON credit_code_limits
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_code_limits' AND row_key = json_array(OLD.key_hash, OLD.window_start);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_code_limits', json_array(OLD.key_hash, OLD.window_start));
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_reverse_insert AFTER INSERT ON credit_code_redemptions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_code_redemptions' AND row_key = json_array(NEW.code_id, NEW.user_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_code_redemptions', json_array(NEW.code_id, NEW.user_id));
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_reverse_update AFTER UPDATE ON credit_code_redemptions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_code_redemptions' AND row_key = json_array(NEW.code_id, NEW.user_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_code_redemptions', json_array(NEW.code_id, NEW.user_id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_code_redemptions' AND row_key = json_array(OLD.code_id, OLD.user_id) AND (OLD.code_id IS NOT NEW.code_id OR OLD.user_id IS NOT NEW.user_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_code_redemptions', json_array(OLD.code_id, OLD.user_id) WHERE OLD.code_id IS NOT NEW.code_id OR OLD.user_id IS NOT NEW.user_id;
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_reverse_delete AFTER DELETE ON credit_code_redemptions
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_code_redemptions' AND row_key = json_array(OLD.code_id, OLD.user_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_code_redemptions', json_array(OLD.code_id, OLD.user_id));
END;

CREATE TRIGGER billing_d1_credit_purchases_reverse_insert AFTER INSERT ON credit_purchases
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_purchases' AND row_key = json_array(NEW.checkout_session_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_purchases', json_array(NEW.checkout_session_id));
END;

CREATE TRIGGER billing_d1_credit_purchases_reverse_update AFTER UPDATE ON credit_purchases
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_purchases' AND row_key = json_array(NEW.checkout_session_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_purchases', json_array(NEW.checkout_session_id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_purchases' AND row_key = json_array(OLD.checkout_session_id) AND (OLD.checkout_session_id IS NOT NEW.checkout_session_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_purchases', json_array(OLD.checkout_session_id) WHERE OLD.checkout_session_id IS NOT NEW.checkout_session_id;
END;

CREATE TRIGGER billing_d1_credit_purchases_reverse_delete AFTER DELETE ON credit_purchases
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_purchases' AND row_key = json_array(OLD.checkout_session_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_purchases', json_array(OLD.checkout_session_id));
END;

CREATE TRIGGER billing_d1_credit_grants_reverse_insert AFTER INSERT ON credit_grants
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_grants' AND row_key = json_array(NEW.grant_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_grants', json_array(NEW.grant_id));
END;

CREATE TRIGGER billing_d1_credit_grants_reverse_update AFTER UPDATE ON credit_grants
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_grants' AND row_key = json_array(NEW.grant_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_grants', json_array(NEW.grant_id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_grants' AND row_key = json_array(OLD.grant_id) AND (OLD.grant_id IS NOT NEW.grant_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_grants', json_array(OLD.grant_id) WHERE OLD.grant_id IS NOT NEW.grant_id;
END;

CREATE TRIGGER billing_d1_credit_grants_reverse_delete AFTER DELETE ON credit_grants
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_grants' AND row_key = json_array(OLD.grant_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_grants', json_array(OLD.grant_id));
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_reverse_insert AFTER INSERT ON credit_welcome_inboxes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_welcome_inboxes' AND row_key = json_array(NEW.inbox);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_welcome_inboxes', json_array(NEW.inbox));
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_reverse_update AFTER UPDATE ON credit_welcome_inboxes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_welcome_inboxes' AND row_key = json_array(NEW.inbox);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_welcome_inboxes', json_array(NEW.inbox));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_welcome_inboxes' AND row_key = json_array(OLD.inbox) AND (OLD.inbox IS NOT NEW.inbox);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_welcome_inboxes', json_array(OLD.inbox) WHERE OLD.inbox IS NOT NEW.inbox;
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_reverse_delete AFTER DELETE ON credit_welcome_inboxes
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_welcome_inboxes' AND row_key = json_array(OLD.inbox);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_welcome_inboxes', json_array(OLD.inbox));
END;

CREATE TRIGGER billing_d1_credit_holds_reverse_insert AFTER INSERT ON credit_holds
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_holds' AND row_key = json_array(NEW.job_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_holds', json_array(NEW.job_id));
END;

CREATE TRIGGER billing_d1_credit_holds_reverse_update AFTER UPDATE ON credit_holds
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_holds' AND row_key = json_array(NEW.job_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_holds', json_array(NEW.job_id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_holds' AND row_key = json_array(OLD.job_id) AND (OLD.job_id IS NOT NEW.job_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_holds', json_array(OLD.job_id) WHERE OLD.job_id IS NOT NEW.job_id;
END;

CREATE TRIGGER billing_d1_credit_holds_reverse_delete AFTER DELETE ON credit_holds
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_holds' AND row_key = json_array(OLD.job_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_holds', json_array(OLD.job_id));
END;

CREATE TRIGGER billing_d1_credit_ledger_reverse_insert AFTER INSERT ON credit_ledger
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_ledger' AND row_key = json_array(NEW.entry_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_ledger', json_array(NEW.entry_id));
END;

CREATE TRIGGER billing_d1_credit_ledger_reverse_update AFTER UPDATE ON credit_ledger
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_ledger' AND row_key = json_array(NEW.entry_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_ledger', json_array(NEW.entry_id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_ledger' AND row_key = json_array(OLD.entry_id) AND (OLD.entry_id IS NOT NEW.entry_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_ledger', json_array(OLD.entry_id) WHERE OLD.entry_id IS NOT NEW.entry_id;
END;

CREATE TRIGGER billing_d1_credit_ledger_reverse_delete AFTER DELETE ON credit_ledger
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_ledger' AND row_key = json_array(OLD.entry_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_ledger', json_array(OLD.entry_id));
END;

CREATE TRIGGER billing_d1_credit_audit_reverse_insert AFTER INSERT ON credit_audit
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_audit' AND row_key = json_array(NEW.audit_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_audit', json_array(NEW.audit_id));
END;

CREATE TRIGGER billing_d1_credit_audit_reverse_update AFTER UPDATE ON credit_audit
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_audit' AND row_key = json_array(NEW.audit_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_audit', json_array(NEW.audit_id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_audit' AND row_key = json_array(OLD.audit_id) AND (OLD.audit_id IS NOT NEW.audit_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_audit', json_array(OLD.audit_id) WHERE OLD.audit_id IS NOT NEW.audit_id;
END;

CREATE TRIGGER billing_d1_credit_audit_reverse_delete AFTER DELETE ON credit_audit
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_audit' AND row_key = json_array(OLD.audit_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_audit', json_array(OLD.audit_id));
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_reverse_insert AFTER INSERT ON credit_balance_snapshot_state
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_balance_snapshot_state' AND row_key = json_array(NEW.id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_balance_snapshot_state', json_array(NEW.id));
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_reverse_update AFTER UPDATE ON credit_balance_snapshot_state
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_balance_snapshot_state' AND row_key = json_array(NEW.id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_balance_snapshot_state', json_array(NEW.id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_balance_snapshot_state' AND row_key = json_array(OLD.id) AND (OLD.id IS NOT NEW.id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_balance_snapshot_state', json_array(OLD.id) WHERE OLD.id IS NOT NEW.id;
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_reverse_delete AFTER DELETE ON credit_balance_snapshot_state
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_balance_snapshot_state' AND row_key = json_array(OLD.id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_balance_snapshot_state', json_array(OLD.id));
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_reverse_insert AFTER INSERT ON credit_balance_snapshots
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_balance_snapshots' AND row_key = json_array(NEW.user_id, NEW.server_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_balance_snapshots', json_array(NEW.user_id, NEW.server_id));
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_reverse_update AFTER UPDATE ON credit_balance_snapshots
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_balance_snapshots' AND row_key = json_array(NEW.user_id, NEW.server_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_balance_snapshots', json_array(NEW.user_id, NEW.server_id));
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_balance_snapshots' AND row_key = json_array(OLD.user_id, OLD.server_id) AND (OLD.user_id IS NOT NEW.user_id OR OLD.server_id IS NOT NEW.server_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) SELECT 'credit_balance_snapshots', json_array(OLD.user_id, OLD.server_id) WHERE OLD.user_id IS NOT NEW.user_id OR OLD.server_id IS NOT NEW.server_id;
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_reverse_delete AFTER DELETE ON credit_balance_snapshots
WHEN (SELECT reverse = 1 AND bypass = 0 FROM billing_d1_state WHERE id = 1)
BEGIN
  DELETE FROM billing_d1_reverse_changes WHERE table_name = 'credit_balance_snapshots' AND row_key = json_array(OLD.user_id, OLD.server_id);
  INSERT INTO billing_d1_reverse_changes (table_name, row_key) VALUES ('credit_balance_snapshots', json_array(OLD.user_id, OLD.server_id));
END;

CREATE TRIGGER credit_audit_ledger
AFTER INSERT ON credit_ledger
WHEN NEW.kind <> 'spend' AND EXISTS (SELECT 1 FROM billing_d1_state WHERE id = 1 AND truth = 'billing' AND bypass = 0)
BEGIN
  INSERT INTO credit_audit(
    audit_id, created_at, event, result, user_id, server_id, actor_user_id, credits_tenths, reference
  )
  VALUES (
    lower(hex(randomblob(16))), NEW.created_at, NEW.kind, 'ok', NEW.user_id, NEW.server_id, NEW.actor_user_id,
    NEW.amount_tenths, NEW.reference
  );
END;

CREATE TRIGGER credit_audit_hold
AFTER INSERT ON credit_holds
WHEN EXISTS (SELECT 1 FROM billing_d1_state WHERE id = 1 AND truth = 'billing' AND bypass = 0)
BEGIN
  INSERT INTO credit_audit(
    audit_id, created_at, event, result, user_id, server_id, actor_user_id, credits_tenths, model_id, reference
  )
  VALUES (
    lower(hex(randomblob(16))), NEW.created_at, 'hold', 'ok', NEW.user_id, NEW.server_id, NEW.actor_user_id,
    NEW.credits_tenths, NEW.model_id, NEW.job_id
  );
END;

CREATE TRIGGER credit_audit_hold_started
AFTER UPDATE OF provider_job_id ON credit_holds
WHEN OLD.provider_job_id IS NULL AND NEW.provider_job_id IS NOT NULL AND NEW.status = 'held' AND EXISTS (SELECT 1 FROM billing_d1_state WHERE id = 1 AND truth = 'billing' AND bypass = 0)
BEGIN
  INSERT INTO credit_audit(
    audit_id, created_at, event, result, user_id, server_id, actor_user_id, credits_tenths, model_id, reference
  )
  VALUES (
    lower(hex(randomblob(16))), CAST(strftime('%s', 'now') AS INTEGER) * 1000, 'started', 'ok', NEW.user_id,
    NEW.server_id, NEW.actor_user_id, NEW.credits_tenths, NEW.model_id, NEW.job_id
  );
END;

CREATE TRIGGER credit_audit_hold_settled
AFTER UPDATE OF status ON credit_holds
WHEN OLD.status = 'held' AND NEW.status <> 'held' AND EXISTS (SELECT 1 FROM billing_d1_state WHERE id = 1 AND truth = 'billing' AND bypass = 0)
BEGIN
  INSERT INTO credit_audit(
    audit_id, created_at, event, result, code, user_id, server_id, actor_user_id, credits_tenths, model_id,
    reference
  )
  VALUES (
    lower(hex(randomblob(16))), COALESCE(NEW.settled_at, CAST(strftime('%s', 'now') AS INTEGER) * 1000),
    NEW.status, CASE WHEN NEW.outcome = 'completed' THEN 'ok' ELSE 'failed' END, NEW.outcome, NEW.user_id,
    NEW.server_id, NEW.actor_user_id, COALESCE(NEW.charged_tenths, NEW.credits_tenths), NEW.model_id, NEW.job_id
  );
END;

CREATE TRIGGER credit_audit_checkout
AFTER INSERT ON credit_purchases
WHEN NEW.status = 'open' AND EXISTS (SELECT 1 FROM billing_d1_state WHERE id = 1 AND truth = 'billing' AND bypass = 0)
BEGIN
  INSERT INTO credit_audit(
    audit_id, created_at, event, result, user_id, server_id, actor_user_id, credits_tenths, reference, detail
  )
  VALUES (
    lower(hex(randomblob(16))), NEW.created_at, 'checkout', 'ok',
    CASE WHEN NEW.server_id IS NULL THEN NEW.user_id END, NEW.server_id, NEW.user_id, NEW.credits * 10,
    NEW.checkout_session_id, json_object('currency', NEW.currency)
  );
END;

CREATE TRIGGER credit_audit_checkout_expired
AFTER UPDATE OF status ON credit_purchases
WHEN OLD.status = 'open' AND NEW.status = 'expired' AND EXISTS (SELECT 1 FROM billing_d1_state WHERE id = 1 AND truth = 'billing' AND bypass = 0)
BEGIN
  INSERT INTO credit_audit(
    audit_id, created_at, event, result, code, user_id, server_id, actor_user_id, credits_tenths, reference
  )
  VALUES (
    lower(hex(randomblob(16))), NEW.updated_at, 'checkout', 'failed', 'expired',
    CASE WHEN NEW.server_id IS NULL THEN NEW.user_id END, NEW.server_id, NEW.user_id, NEW.credits * 10,
    NEW.checkout_session_id
  );
END;
