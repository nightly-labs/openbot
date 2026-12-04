export interface BillingD1Table {
  readonly name: string;
  readonly columns: readonly string[];
  readonly key: readonly string[];
  readonly keyMatch: string;
  readonly primaryKey: boolean;
}

function primaryKeyMatch(key: readonly string[]): string {
  if (key.length === 1) return `${key[0]} IN (SELECT value ->> 0 FROM json_each(?1))`;
  const values = key.map((_, index) => `value ->> ${index}`).join(", ");
  return `(${key.join(", ")}) IN (SELECT ${values} FROM json_each(?1))`;
}

function table(name: string, key: readonly string[], columns: readonly string[]): BillingD1Table {
  return { name, columns, key, keyMatch: primaryKeyMatch(key), primaryKey: true };
}

export const BILLING_D1_TABLES: readonly BillingD1Table[] = [
  table(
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
  table(
    "credit_media_prices",
    ["model_id", "resolution"],
    ["model_id", "resolution", "unit", "credits", "silent_credits", "updated_at"],
  ),
  table(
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
  table("credit_code_limits", ["key_hash", "window_start"], ["key_hash", "window_start", "count"]),
  table(
    "credit_code_redemptions",
    ["code_id", "user_id"],
    ["code_id", "user_id", "server_id", "grant_id", "redeemed_at"],
  ),
  table(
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
  table(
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
  table("credit_welcome_inboxes", ["inbox"], ["inbox", "user_id", "created_at"]),
  table(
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
  table(
    "credit_ledger",
    ["entry_id"],
    ["entry_id", "user_id", "server_id", "amount_tenths", "kind", "actor_user_id", "reference", "created_at"],
  ),
  table(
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
  table("credit_balance_snapshot_state", ["id"], ["id", "through_at"]),
  {
    name: "credit_balance_snapshots",
    columns: ["user_id", "server_id", "ledger_tenths"],
    key: ["user_id", "server_id"],
    keyMatch:
      "user_id IN (SELECT value ->> 0 FROM json_each(?1) WHERE value ->> 0 IS NOT NULL) OR server_id IN (SELECT value ->> 1 FROM json_each(?1) WHERE value ->> 1 IS NOT NULL)",
    primaryKey: false,
  },
];

const BILLING_D1_TABLE_NAMES: ReadonlySet<string> = new Set(BILLING_D1_TABLES.map((entry) => entry.name));

export function billingD1Table(name: string): BillingD1Table | undefined {
  return BILLING_D1_TABLES.find((entry) => entry.name === name);
}

export function billingD1RowJson(entry: BillingD1Table): string {
  return `json_object(${entry.columns.map((column) => `'${column}', ${column}`).join(", ")})`;
}

export function billingD1InsertRows(entry: BillingD1Table): string {
  const values = entry.columns.map((column) => `json_extract(value, '$.${column}')`).join(", ");
  return `INSERT OR REPLACE INTO ${entry.name} (${entry.columns.join(", ")}) SELECT ${values} FROM json_each(?1)`;
}

export function billingD1RowKey(entry: BillingD1Table): string {
  return `json_array(${entry.key.join(", ")})`;
}

export function billingD1UpsertRows(entry: BillingD1Table): string {
  const values = entry.columns.map((column) => `json_extract(value, '$.${column}')`).join(", ");
  const updates = entry.columns
    .filter((column) => !entry.key.includes(column))
    .map((column) => `${column} = excluded.${column}`)
    .join(", ");
  return `INSERT INTO ${entry.name} (${entry.columns.join(", ")}) SELECT ${values} FROM json_each(?1) WHERE true
ON CONFLICT (${entry.key.join(", ")}) DO UPDATE SET ${updates}`;
}

const QUERY_SOURCE = /\b(?:FROM|JOIN)\s+([A-Za-z_][A-Za-z0-9_]*)(\s*\()?/gi;
const COMMON_TABLE_NAME = /\b([A-Za-z_][A-Za-z0-9_]*)\s+AS\s*\(/gi;

export function billingD1QueryTables(sql: string): readonly string[] | null {
  const commonTables = new Set<string>();
  for (const match of sql.matchAll(COMMON_TABLE_NAME)) {
    const name = match[1];
    if (name) commonTables.add(name.toLowerCase());
  }
  const tables = new Set<string>();
  for (const match of sql.matchAll(QUERY_SOURCE)) {
    const name = match[1]?.toLowerCase();
    if (!name || match[2] !== undefined || commonTables.has(name)) continue;
    if (!BILLING_D1_TABLE_NAMES.has(name)) return null;
    tables.add(name);
  }
  return tables.size > 0 ? [...tables].sort() : null;
}
