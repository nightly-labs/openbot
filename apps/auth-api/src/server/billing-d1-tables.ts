import {
  type D1Split,
  type D1SplitTable,
  d1SplitInsertRows,
  d1SplitQueryTables,
  d1SplitRowJson,
  d1SplitTable,
} from "./d1-split-tables";

export type BillingD1Table = D1SplitTable;

export const BILLING_D1_TABLES: readonly D1SplitTable[] = [
  d1SplitTable(
    "credit_media_models",
    ["model_id"],
    [
      "model_id",
      "upstream_id",
      "kind",
      "name",
      "maker",
      "variant",
      "position",
      "enabled",
      "specs",
      "upstream_params",
      "updated_at",
      "upstream",
    ],
  ),
  d1SplitTable(
    "credit_media_prices",
    ["model_id", "resolution"],
    ["model_id", "resolution", "unit", "credits", "silent_credits", "updated_at"],
  ),
  d1SplitTable(
    "credit_codes",
    ["code_id"],
    [
      "code_id",
      "code_hash",
      "credits_tenths",
      "max_redemptions",
      "redemptions",
      "grant_days",
      "expires_at",
      "note",
      "campaign",
      "created_at",
      "disabled_at",
    ],
  ),
  d1SplitTable("credit_code_limits", ["key_hash", "window_start"], ["key_hash", "window_start", "count"]),
  d1SplitTable(
    "credit_code_redemptions",
    ["code_id", "user_id"],
    ["code_id", "user_id", "server_id", "grant_id", "redeemed_at"],
  ),
  d1SplitTable(
    "credit_purchases",
    ["checkout_session_id"],
    [
      "checkout_session_id",
      "user_id",
      "server_id",
      "credits",
      "currency",
      "amount",
      "payment_intent_id",
      "status",
      "created_at",
      "updated_at",
    ],
  ),
  d1SplitTable(
    "credit_grants",
    ["grant_id"],
    [
      "grant_id",
      "user_id",
      "server_id",
      "credits_tenths",
      "remaining_tenths",
      "source",
      "starts_at",
      "expires_at",
      "status",
      "created_at",
      "scope",
    ],
  ),
  d1SplitTable("credit_welcome_inboxes", ["inbox"], ["inbox", "user_id", "created_at"]),
  d1SplitTable(
    "credit_holds",
    ["job_id"],
    [
      "job_id",
      "user_id",
      "server_id",
      "actor_user_id",
      "model_id",
      "credits_tenths",
      "status",
      "outcome",
      "charged_tenths",
      "provider_job_id",
      "created_at",
      "check_at",
      "expires_at",
      "settled_at",
      "submitted_at",
      "upstream",
      "upstream_model",
      "upstream_params",
      "submit_lease_until",
      "upstream_fields",
      "funding",
      "via_server_id",
      "failure_reason",
    ],
  ),
  d1SplitTable(
    "credit_ledger",
    ["entry_id"],
    ["entry_id", "user_id", "server_id", "amount_tenths", "kind", "actor_user_id", "reference", "created_at"],
  ),
  d1SplitTable(
    "credit_audit",
    ["audit_id"],
    [
      "audit_id",
      "created_at",
      "event",
      "result",
      "code",
      "user_id",
      "server_id",
      "actor_user_id",
      "credits_tenths",
      "model_id",
      "reference",
      "detail",
    ],
  ),
  d1SplitTable("credit_balance_snapshot_state", ["id"], ["id", "through_at"]),
  {
    name: "credit_balance_snapshots",
    columns: ["user_id", "server_id", "ledger_tenths"],
    key: ["user_id", "server_id"],
    keyMatch:
      "user_id IN (SELECT value ->> 0 FROM json_each(?1) WHERE value ->> 0 IS NOT NULL) OR server_id IN (SELECT value ->> 1 FROM json_each(?1) WHERE value ->> 1 IS NOT NULL)",
    primaryKey: false,
  },
];

const BILLING_D1_SUM_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  credit_media_prices: ["credits", "silent_credits"],
  credit_codes: ["credits_tenths", "redemptions", "max_redemptions"],
  credit_code_limits: ["count"],
  credit_purchases: ["credits", "amount"],
  credit_grants: ["credits_tenths", "remaining_tenths"],
  credit_holds: ["credits_tenths", "charged_tenths"],
  credit_ledger: ["amount_tenths"],
  credit_audit: ["credits_tenths"],
  credit_balance_snapshot_state: ["through_at"],
  credit_balance_snapshots: ["ledger_tenths"],
};

export const BILLING_D1: D1Split = {
  prefix: "billing",
  tables: BILLING_D1_TABLES,
  sumColumns: BILLING_D1_SUM_COLUMNS,
};

const BILLING_D1_TABLE_NAMES: ReadonlySet<string> = new Set(BILLING_D1_TABLES.map((entry) => entry.name));

export const billingD1RowJson = d1SplitRowJson;

export const billingD1InsertRows = d1SplitInsertRows;

export function billingD1QueryTables(sql: string): readonly string[] | null {
  return d1SplitQueryTables(sql, BILLING_D1_TABLE_NAMES);
}
