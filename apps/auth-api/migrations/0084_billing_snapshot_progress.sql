CREATE TABLE IF NOT EXISTS billing_snapshot_rows (
  snapshot_day TEXT NOT NULL,
  product TEXT NOT NULL CHECK(product IN ('server', 'license')),
  stripe_subscription_id TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK(outcome IN ('counted', 'not_counted', 'skipped', 'retry')),
  error_code TEXT CHECK(error_code IN ('stripe', 'missing_subscription', 'invalid_subscription', 'currency')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  status TEXT CHECK(status IN ('active', 'past_due')),
  amount_minor INTEGER CHECK(amount_minor >= 0),
  currency TEXT,
  interval TEXT CHECK(interval IN ('month', 'year')),
  quantity INTEGER CHECK(quantity >= 0),
  cancel_at_period_end INTEGER CHECK(cancel_at_period_end IN (0, 1)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (snapshot_day, product, stripe_subscription_id),
  CHECK(
    outcome <> 'counted'
    OR (
      status IS NOT NULL
      AND amount_minor IS NOT NULL
      AND currency IS NOT NULL
      AND interval IS NOT NULL
      AND quantity IS NOT NULL
      AND cancel_at_period_end IS NOT NULL
    )
  )
);
