ALTER TABLE billing_d1_capture ADD COLUMN closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1));

ALTER TABLE billing_d1_capture ADD COLUMN bypass INTEGER NOT NULL DEFAULT 0 CHECK (bypass IN (0, 1));

CREATE TRIGGER billing_d1_credit_media_models_fence_insert BEFORE INSERT ON credit_media_models
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_models_fence_update BEFORE UPDATE ON credit_media_models
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_models_fence_delete BEFORE DELETE ON credit_media_models
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_prices_fence_insert BEFORE INSERT ON credit_media_prices
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_prices_fence_update BEFORE UPDATE ON credit_media_prices
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_media_prices_fence_delete BEFORE DELETE ON credit_media_prices
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_codes_fence_insert BEFORE INSERT ON credit_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_codes_fence_update BEFORE UPDATE ON credit_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_codes_fence_delete BEFORE DELETE ON credit_codes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_limits_fence_insert BEFORE INSERT ON credit_code_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_limits_fence_update BEFORE UPDATE ON credit_code_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_limits_fence_delete BEFORE DELETE ON credit_code_limits
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_fence_insert BEFORE INSERT ON credit_code_redemptions
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_fence_update BEFORE UPDATE ON credit_code_redemptions
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_code_redemptions_fence_delete BEFORE DELETE ON credit_code_redemptions
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_purchases_fence_insert BEFORE INSERT ON credit_purchases
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_purchases_fence_update BEFORE UPDATE ON credit_purchases
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_purchases_fence_delete BEFORE DELETE ON credit_purchases
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_grants_fence_insert BEFORE INSERT ON credit_grants
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_grants_fence_update BEFORE UPDATE ON credit_grants
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_grants_fence_delete BEFORE DELETE ON credit_grants
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_fence_insert BEFORE INSERT ON credit_welcome_inboxes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_fence_update BEFORE UPDATE ON credit_welcome_inboxes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_welcome_inboxes_fence_delete BEFORE DELETE ON credit_welcome_inboxes
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_holds_fence_insert BEFORE INSERT ON credit_holds
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_holds_fence_update BEFORE UPDATE ON credit_holds
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_holds_fence_delete BEFORE DELETE ON credit_holds
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_ledger_fence_insert BEFORE INSERT ON credit_ledger
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_ledger_fence_update BEFORE UPDATE ON credit_ledger
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_ledger_fence_delete BEFORE DELETE ON credit_ledger
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_audit_fence_insert BEFORE INSERT ON credit_audit
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_audit_fence_update BEFORE UPDATE ON credit_audit
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_audit_fence_delete BEFORE DELETE ON credit_audit
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_fence_insert BEFORE INSERT ON credit_balance_snapshot_state
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_fence_update BEFORE UPDATE ON credit_balance_snapshot_state
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshot_state_fence_delete BEFORE DELETE ON credit_balance_snapshot_state
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_fence_insert BEFORE INSERT ON credit_balance_snapshots
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_fence_update BEFORE UPDATE ON credit_balance_snapshots
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

CREATE TRIGGER billing_d1_credit_balance_snapshots_fence_delete BEFORE DELETE ON credit_balance_snapshots
WHEN (SELECT closed = 1 AND bypass = 0 FROM billing_d1_capture WHERE id = 1)
BEGIN
  SELECT RAISE(ABORT, 'billing_d1_moved');
END;

DROP TRIGGER IF EXISTS credit_audit_ledger;

CREATE TRIGGER credit_audit_ledger
AFTER INSERT ON credit_ledger
WHEN NEW.kind <> 'spend' AND NOT EXISTS (SELECT 1 FROM billing_d1_capture WHERE id = 1 AND bypass = 1)
BEGIN
  INSERT INTO credit_audit(
    audit_id, created_at, event, result, user_id, server_id, actor_user_id, credits_tenths, reference
  )
  VALUES (
    lower(hex(randomblob(16))), NEW.created_at, NEW.kind, 'ok', NEW.user_id, NEW.server_id, NEW.actor_user_id,
    NEW.amount_tenths, NEW.reference
  );
END;

DROP TRIGGER IF EXISTS credit_audit_hold;

CREATE TRIGGER credit_audit_hold
AFTER INSERT ON credit_holds
WHEN NOT EXISTS (SELECT 1 FROM billing_d1_capture WHERE id = 1 AND bypass = 1)
BEGIN
  INSERT INTO credit_audit(
    audit_id, created_at, event, result, user_id, server_id, actor_user_id, credits_tenths, model_id, reference
  )
  VALUES (
    lower(hex(randomblob(16))), NEW.created_at, 'hold', 'ok', NEW.user_id, NEW.server_id, NEW.actor_user_id,
    NEW.credits_tenths, NEW.model_id, NEW.job_id
  );
END;

DROP TRIGGER IF EXISTS credit_audit_hold_started;

CREATE TRIGGER credit_audit_hold_started
AFTER UPDATE OF provider_job_id ON credit_holds
WHEN OLD.provider_job_id IS NULL AND NEW.provider_job_id IS NOT NULL AND NEW.status = 'held' AND NOT EXISTS (SELECT 1 FROM billing_d1_capture WHERE id = 1 AND bypass = 1)
BEGIN
  INSERT INTO credit_audit(
    audit_id, created_at, event, result, user_id, server_id, actor_user_id, credits_tenths, model_id, reference
  )
  VALUES (
    lower(hex(randomblob(16))), CAST(strftime('%s', 'now') AS INTEGER) * 1000, 'started', 'ok', NEW.user_id,
    NEW.server_id, NEW.actor_user_id, NEW.credits_tenths, NEW.model_id, NEW.job_id
  );
END;

DROP TRIGGER IF EXISTS credit_audit_hold_settled;

CREATE TRIGGER credit_audit_hold_settled
AFTER UPDATE OF status ON credit_holds
WHEN OLD.status = 'held' AND NEW.status <> 'held' AND NOT EXISTS (SELECT 1 FROM billing_d1_capture WHERE id = 1 AND bypass = 1)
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

DROP TRIGGER IF EXISTS credit_audit_checkout;

CREATE TRIGGER credit_audit_checkout
AFTER INSERT ON credit_purchases
WHEN NEW.status = 'open' AND NOT EXISTS (SELECT 1 FROM billing_d1_capture WHERE id = 1 AND bypass = 1)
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

DROP TRIGGER IF EXISTS credit_audit_checkout_expired;

CREATE TRIGGER credit_audit_checkout_expired
AFTER UPDATE OF status ON credit_purchases
WHEN OLD.status = 'open' AND NEW.status = 'expired' AND NOT EXISTS (SELECT 1 FROM billing_d1_capture WHERE id = 1 AND bypass = 1)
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
